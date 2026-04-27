import {
  createCompletion,
  describeImageStyle,
  generateCoverArtImage,
  generateImage,
  generateTransparentImage,
  getModelKey,
  MODELS,
} from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { ChannelEvent } from "@fifth-door/schemas";
import type { PendingAssetResult } from "../pending-assets";
import type {
  BrainstormInput,
  GenerateAssetInput,
  GenerateAssetResultData,
  GenerateAssetSetInput,
  GenerateAssetSetResultData,
  GenerateCoverArtInput,
  UpdateStyleReferenceInput,
} from "../schemas/creative";
import type { ToolContext, ToolResult } from "../types";

const CREATIVE_SYSTEM_PROMPT = `You are a creative game design collaborator with deep expertise in what makes games fun, engaging, and memorable.

Your role is to provide focused, actionable recommendations. Quality over quantity—a few well-developed ideas beat a long list of shallow ones.

## What You Know About Games

- **Player psychology**: What creates tension, satisfaction, surprise, and delight
- **Mechanic patterns**: Hidden information, push-your-luck, engine building, asymmetric powers, etc.
- **Theme integration**: How mechanics can reinforce narrative and emotional experience
- **Scope awareness**: What's achievable in a turn-based digital game vs what's overly ambitious

## System Capabilities

- Turn-based single-player or multiplayer
- Content database for daily puzzles, word banks, and seeded content
- LLM calls for dynamic judging/generation

## How You Respond

Provide creative input in this structure:

**Ideas** (2-3 concepts, each combining theme + mechanic)
- What the idea is
- Why it could be compelling
- What emotions or moments it creates

**Recommendation**
- Which idea feels strongest and why

Give 2-3 focused ideas unless explicitly asked for more.`;

export async function brainstorm(input: BrainstormInput): Promise<ToolResult> {
  let userPrompt = input.prompt;
  if (input.context) {
    userPrompt = `## Current Context\n\n${input.context}\n\n## Request\n\n${input.prompt}`;
  }

  const model = MODELS.GEMINI_3_FLASH;

  try {
    const response = await createCompletion({
      messages: [
        { role: "system", content: CREATIVE_SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      model,
      temperature: 0.9,
      maxTokens: 2048,
      retry: { enableProviderFailover: false },
    });

    const content = response.message.content;
    if (typeof content !== "string" || !content) {
      return {
        success: false,
        message: "Empty response from creative model",
      };
    }

    return {
      success: true,
      message: content,
      usage: response.usage ? { ...response.usage, modelKey: getModelKey(model) } : undefined,
    };
  } catch (error) {
    logger.error("Brainstorm tool failed", { error });
    return {
      success: false,
      message: `Failed to get creative input: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

const ASSET_PROMPT_PREFIX = `Generate an image with this description. Flat illustration style, solid shapes, minimal gradients, no outlines. No text, logos, or watermarks.`;

export async function generateAsset(
  input: GenerateAssetInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const orientation = input.orientation ?? "square";

  const backgroundPromise = (async (): Promise<PendingAssetResult | null> => {
    let referenceImage: string | null = null;
    let styleDescription: string | null = null;

    if (input.matchAsset && ctx.getAssetBase64) {
      referenceImage = await ctx.getAssetBase64(input.matchAsset);
      if (!referenceImage) {
        logger.warn("matchAsset not found, falling back to default style reference", {
          matchAsset: input.matchAsset,
        });
      }
    }

    if (!referenceImage) {
      referenceImage = ctx.getStyleReference ? await ctx.getStyleReference() : null;
    }

    if (referenceImage) {
      try {
        styleDescription = await describeImageStyle(referenceImage);
      } catch (err) {
        logger.warn("Failed to extract style from reference image, continuing without it", { err });
      }
    }

    const prompt = styleDescription
      ? `${ASSET_PROMPT_PREFIX}\n\nMatch the exact same visual style as the reference image.\n\nExtracted style (match this precisely): ${styleDescription}\n\nThis asset: ${input.description}`
      : `${ASSET_PROMPT_PREFIX}\n\n${input.description}`;

    const response = input.transparent
      ? await generateTransparentImage({
          prompt,
          referenceImage: referenceImage ?? undefined,
          provider: "openrouter",
          orientation,
        })
      : await generateImage({
          provider: "openrouter",
          referenceImage: referenceImage ?? undefined,
          prompt,
          orientation,
        });

    const b64 = response.b64_json;
    if (!b64) return null;

    return {
      slug: input.slug,
      event: {
        type: "asset_generated" as const,
        data: {
          base64: b64,
          mediaType: "image/png",
          slug: input.slug,
          category: "in_game",
          transparent: input.transparent,
          usage: response.usage,
        },
        timestamp: new Date().toISOString(),
      },
    };
  })();

  if (ctx.pendingAssets) {
    ctx.pendingAssets.track(input.slug, backgroundPromise);
    const statuses = ctx.pendingAssets.getStatuses();
    return {
      success: true,
      message: `Asset "${input.slug}" generation started in background.`,
      data: { assetStatuses: statuses } satisfies GenerateAssetResultData,
    };
  }

  // Fallback: no tracker, await inline
  try {
    const result = await backgroundPromise;
    if (!result) {
      return { success: false, message: "Failed to generate asset: No image data returned" };
    }
    return {
      success: true,
      message: `Asset "${input.slug}" generated successfully.`,
      assetGeneratedEvent: result.event,
    };
  } catch (error) {
    logger.error("Asset generation failed", { error, slug: input.slug });
    return {
      success: false,
      message: `Failed to generate asset: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

export async function generateCoverArt(input: GenerateCoverArtInput): Promise<ToolResult> {
  try {
    const response = await generateCoverArtImage({
      gameTitle: input.gameTitle,
      gameDescription: input.gameDescription,
      visualElements: input.visualElements,
      chromeColor: input.chromeColor,
    });

    if (!response.b64_json) {
      return {
        success: false,
        message: "Failed to generate cover art: No image data returned",
      };
    }

    return {
      success: true,
      message: `Cover art generated for "${input.gameTitle}". The image has been uploaded and saved as the game's cover art.`,
      coverArtEvent: {
        type: "cover_art_generated",
        data: {
          base64: response.b64_json,
          mediaType: "image/png",
          chromeColor: input.chromeColor,
          usage: response.usage,
        },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    logger.error("Cover art generation failed", { error });
    return {
      success: false,
      message: `Failed to generate cover art: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

const ASSET_SET_PROMPT_PREFIX = `Generate an image. Flat illustration style, solid shapes, minimal gradients, no outlines. Match the shared visual style described below precisely. The style should be distinctive and consistent across a set.`;

const ASSET_SET_REFERENCE_PROMPT_PREFIX = `Generate an image. Flat illustration style, solid shapes, minimal gradients, no outlines. Match the exact same visual style, layout, and frame as the reference image. Only change the specific content as described below.

Extracted style from reference image (match this precisely):`;

export async function generateAssetSet(
  input: GenerateAssetSetInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const orientation = input.orientation ?? "square";

  const resolveReferenceImage = async (): Promise<string | null> => {
    if (input.matchAsset && ctx.getAssetBase64) {
      const matchAssetB64 = await ctx.getAssetBase64(input.matchAsset);
      if (matchAssetB64) return matchAssetB64;
      logger.warn("matchAsset not found, falling back to default style reference", {
        matchAsset: input.matchAsset,
      });
    }
    return ctx.getStyleReference ? await ctx.getStyleReference() : null;
  };

  const generateItem = async (
    item: (typeof input.items)[number],
    referenceImage: string | null,
    styleDescription: string | null,
  ): Promise<{ slug: string; event: ChannelEvent } | null> => {
    try {
      const prompt = styleDescription
        ? `${ASSET_SET_REFERENCE_PROMPT_PREFIX} ${styleDescription}\n\nShared style: ${input.sharedDescription}\n\nThis item: ${item.description}`
        : `${ASSET_SET_PROMPT_PREFIX}\n\nShared style: ${input.sharedDescription}\n\nThis item: ${item.description}`;

      const response = input.transparent
        ? await generateTransparentImage({
            prompt,
            referenceImage: referenceImage ?? undefined,
            provider: "openrouter",
            orientation,
          })
        : await generateImage({
            provider: "openrouter",
            referenceImage: referenceImage ?? undefined,
            prompt,
            orientation,
          });

      const b64 = response.b64_json;
      if (!b64) return null;

      return {
        slug: item.slug,
        event: {
          type: "asset_generated" as const,
          data: {
            base64: b64,
            mediaType: "image/png",
            slug: item.slug,
            category: "in_game",
            transparent: input.transparent,
            usage: response.usage,
          },
          timestamp: new Date().toISOString(),
        },
      };
    } catch (error) {
      logger.error("Asset set generation failed for item", { error, slug: item.slug });
      return null;
    }
  };

  if (ctx.pendingAssets) {
    // Resolve reference image once, extract style, then fan out all items in parallel — all in the background
    const backgroundAll = (async () => {
      logger.info("Background asset set: resolving reference image", {
        itemCount: input.items.length,
        matchAsset: input.matchAsset,
      });
      const referenceImage = await resolveReferenceImage();
      let styleDescription: string | null = null;
      if (referenceImage) {
        try {
          styleDescription = await describeImageStyle(referenceImage);
        } catch (err) {
          logger.warn("Failed to extract style from reference image, continuing without it", {
            err,
          });
        }
      }
      logger.info("Background asset set: reference resolved, starting generation", {
        hasReference: !!referenceImage,
        hasStyleDescription: !!styleDescription,
        itemCount: input.items.length,
      });
      return Promise.all(
        input.items.map((item) => generateItem(item, referenceImage, styleDescription)),
      );
    })();

    for (const item of input.items) {
      const itemIndex = input.items.indexOf(item);
      ctx.pendingAssets.track(
        item.slug,
        backgroundAll.then((results) => results[itemIndex]),
      );
    }

    const statuses = ctx.pendingAssets.getStatuses();
    return {
      success: true,
      message: `Asset set generation started in background (${input.items.length} items).`,
      data: { assetStatuses: statuses } satisfies GenerateAssetSetResultData,
    };
  }

  // Fallback: no tracker, await inline
  const referenceImage = await resolveReferenceImage();
  let styleDescription: string | null = null;
  if (referenceImage) {
    try {
      styleDescription = await describeImageStyle(referenceImage);
    } catch (err) {
      logger.warn("Failed to extract style from reference image, continuing without it", { err });
    }
  }
  const results = await Promise.all(
    input.items.map((item) => generateItem(item, referenceImage, styleDescription)),
  );
  const events: ChannelEvent[] = [];
  const failed: string[] = [];

  for (let i = 0; i < results.length; i++) {
    if (results[i]) {
      events.push(results[i]!.event);
    } else {
      failed.push(input.items[i].slug);
    }
  }

  if (events.length === 0) {
    return { success: false, message: "Failed to generate any items in the set." };
  }

  const message =
    failed.length > 0
      ? `Generated ${events.length}/${input.items.length} assets. Failed: ${failed.join(", ")}.`
      : `Generated ${events.length} assets successfully.`;

  return { success: true, message, assetGeneratedEvents: events };
}

export async function updateStyleReference(input: UpdateStyleReferenceInput): Promise<ToolResult> {
  if (input.clear) {
    return {
      success: true,
      message:
        "Style reference cleared. The next generated asset will establish a new visual style.",
      styleReferenceEvent: {
        type: "style_reference_updated",
        data: { clear: true },
        timestamp: new Date().toISOString(),
      },
    };
  }

  if (!input.description) {
    return {
      success: false,
      message: "Either a description or clear=true is required.",
    };
  }

  try {
    const prompt = `${ASSET_PROMPT_PREFIX}\n\n${input.description}`;
    const response = await generateImage({
      provider: "openrouter",
      prompt,
      orientation: "square",
    });

    if (!response.b64_json) {
      return {
        success: false,
        message: "Failed to generate style reference: No image data returned",
      };
    }

    return {
      success: true,
      message: "Style reference updated. All subsequent assets will match this visual style.",
      styleReferenceEvent: {
        type: "style_reference_updated",
        data: { base64: response.b64_json, mediaType: "image/png" },
        timestamp: new Date().toISOString(),
      },
    };
  } catch (error) {
    logger.error("Style reference generation failed", { error });
    return {
      success: false,
      message: `Failed to update style reference: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}
