import { logger } from "@fifth-door/logger";
import type OpenAI from "openai";
import { gemini as getGeminiClient, openai, openrouter } from "./clients";
import { retryWithBackoff } from "./retry";

type Provider = "openai" | "openrouter" | "imagen";
type Orientation = "square" | "portrait" | "landscape";
type Quality = "low" | "medium" | "high";

// Provider-specific return types
type OpenRouterImageModel = string;
type OpenRouterAspectRatio = "1:1" | "3:4" | "4:3";
type ImagenModel = "imagen-4.0-fast-generate-001" | "imagen-4.0-generate-001";
type ImagenAspectRatio = "1:1" | "3:4" | "4:3" | "9:16" | "16:9";
type OpenAIModel = "gpt-image-1.5";
type OpenAISize = "1024x1024" | "1024x1536" | "1536x1024";

const DEFAULT_OPENROUTER_IMAGE_MODEL = "google/gemini-3-pro-image-preview";

const IMAGE_REQUEST_TIMEOUT = 60_000;

// Unified mapping functions
function getSize(provider: Provider, orientation: Orientation): OpenAISize | undefined {
  if (provider !== "openai") return undefined;

  const sizes: Record<Orientation, OpenAISize> = {
    square: "1024x1024",
    portrait: "1024x1536",
    landscape: "1536x1024",
  };
  return sizes[orientation];
}

function getOpenRouterAspectRatio(orientation: Orientation): OpenRouterAspectRatio {
  const aspectRatios: Record<Orientation, OpenRouterAspectRatio> = {
    square: "1:1",
    portrait: "3:4",
    landscape: "4:3",
  };
  return aspectRatios[orientation];
}

function getDefaultOpenRouterImageModel(): OpenRouterImageModel {
  const configuredModel = process.env.OPENROUTER_IMAGE_MODEL?.trim();
  return configuredModel || DEFAULT_OPENROUTER_IMAGE_MODEL;
}

function resolveOpenRouterImageModel(
  model: OpenRouterImageModel | undefined,
): OpenRouterImageModel {
  if (model?.includes("/")) return model;
  return getDefaultOpenRouterImageModel();
}

function getImagenAspectRatio(orientation: Orientation): ImagenAspectRatio {
  const aspectRatios: Record<Orientation, ImagenAspectRatio> = {
    square: "1:1",
    portrait: "3:4",
    landscape: "4:3",
  };
  return aspectRatios[orientation];
}

interface OpenRouterImageParams {
  provider: "openrouter";
  prompt: string;
  model?: OpenRouterImageModel;
  orientation?: Orientation;
  quality?: Quality;
  referenceImage?: string;
  systemInstruction?: string;
}

interface ImagenImageParams {
  provider: "imagen";
  prompt: string;
  model?: ImagenModel;
  orientation?: Orientation;
  quality?: Quality;
}

interface OpenAIImageParams {
  provider: "openai";
  prompt: string;
  model?: OpenAIModel;
  orientation?: Orientation;
  quality?: Quality;
}

type GenerateImageParams = OpenRouterImageParams | ImagenImageParams | OpenAIImageParams;

const IMAGE_MODEL_KEYS = {
  OPENROUTER_IMAGE: "IMAGE_OPENROUTER",
  GPT_IMAGE_1: "IMAGE_GPT_IMAGE_1",
  GPT_IMAGE_1_5: "IMAGE_GPT_IMAGE_1_5",
} as const;

export interface ImageGenerationUsage {
  modelKey: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost?: number;
}

interface GenerateImageResponse {
  b64_json?: string;
  url?: string;
  revisedPrompt?: string;
  usage?: ImageGenerationUsage[];
}

/**
 * Generate an image using OpenAI, OpenRouter, or Imagen
 */
export async function generateImage(params: GenerateImageParams): Promise<GenerateImageResponse> {
  logger.info("Generating image", {
    provider: params.provider,
    model: (params as { model?: string }).model,
    orientation: (params as { orientation?: string }).orientation ?? "square",
    quality: (params as { quality?: string }).quality,
    hasReferenceImage: !!(params as { referenceImage?: string }).referenceImage,
  });

  if (params.provider === "openrouter") {
    return generateImageWithOpenRouter({
      prompt: params.prompt,
      model: params.model,
      orientation: params.orientation,
      referenceImage: params.referenceImage,
      systemInstruction: params.systemInstruction,
    });
  }
  if (params.provider === "imagen") {
    return generateImageWithImagen(params);
  }
  return generateImageWithOpenAI(params);
}

interface OpenRouterImagePart {
  image_url?: { url?: string };
  imageUrl?: { url?: string };
}

interface OpenRouterImageMessage {
  images?: OpenRouterImagePart[];
}

function extractDataUrlImage(dataUrl?: string): { b64_json?: string; url?: string } | null {
  if (!dataUrl) return null;
  const trimmed = dataUrl.trim();

  if (trimmed.startsWith("data:")) {
    const commaIndex = trimmed.indexOf(",");
    if (commaIndex > 0) {
      return { b64_json: trimmed.slice(commaIndex + 1) };
    }
    return null;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return { url: trimmed };
  }

  return null;
}

function extractOpenRouterImage(
  message: OpenRouterImageMessage | undefined,
): GenerateImageResponse {
  const imageUrl = message?.images?.[0]?.image_url?.url ?? message?.images?.[0]?.imageUrl?.url;
  const extracted = extractDataUrlImage(imageUrl);

  if (!extracted) {
    throw new Error("No image data (message.images[0].image_url.url) in OpenRouter response");
  }

  return extracted;
}

type OpenRouterMessageContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface OpenRouterImageGenerationParams {
  prompt: string;
  model?: OpenRouterImageModel;
  orientation?: Orientation;
  referenceImage?: string;
  systemInstruction?: string;
}

async function generateImageWithOpenRouter(
  params: OpenRouterImageGenerationParams,
): Promise<GenerateImageResponse> {
  const { prompt, model, orientation = "square", referenceImage, systemInstruction } = params;
  const modelName = resolveOpenRouterImageModel(model);

  const userParts: OpenRouterMessageContentPart[] = [{ type: "text", text: prompt }];
  if (referenceImage) {
    userParts.push({
      type: "image_url",
      image_url: { url: `data:image/png;base64,${referenceImage}` },
    });
  }

  const messages: Array<{
    role: "system" | "user";
    content: string | OpenRouterMessageContentPart[];
  }> = [
    ...(systemInstruction ? [{ role: "system" as const, content: systemInstruction }] : []),
    { role: "user" as const, content: userParts },
  ];

  const response = await retryWithBackoff(
    () =>
      openrouter.chat.completions.create(
        {
          model: modelName,
          messages,
          modalities: ["image", "text"],
          image_config: {
            aspect_ratio: getOpenRouterAspectRatio(orientation),
            image_size: "1K",
          },
        } as unknown as OpenAI.ChatCompletionCreateParamsNonStreaming,
        { timeout: IMAGE_REQUEST_TIMEOUT },
      ),
    { context: `OpenRouter image generation (${modelName})` },
  );

  const message = response.choices[0]?.message as unknown as OpenRouterImageMessage | undefined;
  const result = extractOpenRouterImage(message);

  const responseUsage = response.usage as (OpenAI.CompletionUsage & { cost?: number }) | undefined;
  if (responseUsage) {
    result.usage = [
      {
        modelKey: IMAGE_MODEL_KEYS.OPENROUTER_IMAGE,
        inputTokens: responseUsage.prompt_tokens ?? 0,
        outputTokens: responseUsage.completion_tokens ?? 0,
        totalTokens: responseUsage.total_tokens ?? 0,
        cost: responseUsage.cost,
      },
    ];
  }

  return result;
}

/**
 * Generate an image using Google's Imagen
 * Higher quality standalone image generation
 * - imagen-4.0-fast-generate-001: Fast (~5s)
 * - imagen-4.0-generate-002: Quality (~20s)
 */
async function generateImageWithImagen(params: ImagenImageParams): Promise<GenerateImageResponse> {
  const {
    prompt,
    quality = "low",
    model = quality === "low" ? "imagen-4.0-fast-generate-001" : "imagen-4.0-generate-001",
    orientation = "square",
  } = params;

  const response = await retryWithBackoff(
    () =>
      getGeminiClient().models.generateImages({
        model,
        prompt,
        config: {
          numberOfImages: 1,
          outputMimeType: "image/png",
          aspectRatio: getImagenAspectRatio(orientation),
        },
      }),
    { context: `Imagen generation (${model})` },
  );

  const imageBytes = response.generatedImages?.[0]?.image?.imageBytes;
  if (!imageBytes) {
    throw new Error("No image data in Imagen response");
  }

  return {
    b64_json: imageBytes,
  };
}

// =============================================================================
// Cover art generation
// =============================================================================

interface GenerateCoverArtImageParams {
  gameTitle: string;
  gameDescription: string;
  visualElements?: string;
  chromeColor?: string;
}

/**
 * Generate cover art for a game using the standard Fifth Door art style.
 * Returns base64-encoded PNG image data.
 */
export async function generateCoverArtImage(
  params: GenerateCoverArtImageParams,
): Promise<GenerateImageResponse> {
  const { gameTitle, gameDescription, visualElements, chromeColor } = params;
  const visualHint = visualElements ? `\n- Include these visual elements: ${visualElements}` : "";

  const backgroundInstruction = chromeColor
    ? `The background MUST be solid ${chromeColor}. Use contrasting accent colors from the palette for visual elements on top of this background. Only use this color for the background and no other colors.`
    : `Pick a single background color from the palette and use it for the entire background of the image.`;

  const prompt = `You are an expert Game Art Designer specializing in creating visually stunning, fun, bright and polished cover images for games. Generate a cover image for the following game:

**Game Title:** ${gameTitle}
**Game Description:** ${gameDescription}${visualHint}

## Visual Style Requirements

- **Art Style:** Flat illustration style with solid shapes, minimal gradients, and no outlines
- **Perspective:** Straight-on perspective (no isometric or 3D effects)
- **Mood:** Fun, playful, and inviting - should make players want to try the game
- **Composition:** Clean, uncluttered design with clear focal point

## Color Palette (use these brand colors)

- Dark Green: #074030
- Bright Blue: #1857FA
- Orange: #EC5027
- Yellow: #FFA500
- Violet: #5211DC
- Black: #000000
- White: #FFFFFF

${backgroundInstruction}

## Critical Constraints

- NO text, titles, subtitles, or words of any kind
- NO logos, watermarks, or UI elements
- NO realistic photo-style imagery
- NO complex textures or detailed shading
- Focus on iconic, recognizable symbols that represent the game's theme
- Keep all visual elements at least 15px away from every edge — the border area should be only the background color`;

  return generateImage({
    provider: "openrouter",
    prompt,
    model: getDefaultOpenRouterImageModel(),
    orientation: "square",
  });
}

// =============================================================================
// Transparent image generation
// =============================================================================

const IN_GAME_TRANSPARENT_SYSTEM_INSTRUCTION = `Generate the image on a solid #39FF14 background.
No text, logos, UI, subtitles, or watermarks.
The subject should be cleanly separated from the background with no blending.
The subject must fill the entire frame with minimal margins — no excessive padding or whitespace around it.`;

const TRANSPARENT_PROMPT_SUFFIX = `

CRITICAL: The image MUST have a solid #39FF14 (bright green) background ONLY. Do NOT add any decorative frames, borders, tiles, cards, shadows, or background elements around the subject. The subject must sit directly on the flat green background with clean, sharp edges.`;

interface GenerateTransparentImageParams {
  prompt: string;
  referenceImage?: string;
  provider?: "openrouter";
  model?: OpenRouterImageModel;
  orientation?: Orientation;
}

/**
 * Generate a transparent image in two steps:
 * 1. OpenRouter generates the image on a #39FF14 background (optionally using a style reference)
 * 2. Chroma key removal replaces #39FF14 pixels with transparency
 */
export async function generateTransparentImage(
  params: GenerateTransparentImageParams,
): Promise<GenerateImageResponse> {
  const { prompt, referenceImage, model, orientation = "square" } = params;
  const finalPrompt = prompt + TRANSPARENT_PROMPT_SUFFIX;

  const result = await generateImage({
    provider: "openrouter",
    prompt: finalPrompt,
    model,
    orientation,
    referenceImage,
    systemInstruction: IN_GAME_TRANSPARENT_SYSTEM_INSTRUCTION,
  });

  const generatedB64 = result.b64_json;
  if (!generatedB64) {
    throw new Error("No image data in transparent image generation response");
  }

  logger.info(`[transparent] Step 2: Removing background with gpt-image-1`);
  const step2Result = await removeGreenBackground(generatedB64, orientation);
  const step1Usage = result.usage ?? [];
  const allUsage = [...step1Usage, ...(step2Result.usage ?? [])];
  step2Result.usage = allUsage.length > 0 ? allUsage : undefined;
  return step2Result;
}

async function removeGreenBackground(
  b64: string,
  orientation: Orientation = "square",
): Promise<GenerateImageResponse> {
  const imageBuffer = Buffer.from(b64, "base64");
  const imageFile = new File([imageBuffer], "transparent.png", { type: "image/png" });

  const editResponse = await openai.images.edit(
    {
      model: "gpt-image-1",
      image: imageFile,
      prompt: "remove the color #39FF14, and make those pixels transparent",
      size: getSize("openai", orientation),
      output_format: "png",
      background: "transparent",
    },
    { timeout: IMAGE_REQUEST_TIMEOUT },
  );

  if (!editResponse.data || editResponse.data.length === 0) {
    throw new Error("No image data in OpenAI background removal response");
  }

  const editedImage = editResponse.data[0];
  if (!editedImage?.b64_json && !editedImage?.url) {
    throw new Error("No image data (b64_json or url) in OpenAI background removal response");
  }

  const editUsage = editResponse.usage;

  return {
    b64_json: editedImage.b64_json,
    url: editedImage.url,
    usage: editUsage
      ? [
          {
            modelKey: IMAGE_MODEL_KEYS.GPT_IMAGE_1,
            inputTokens: editUsage.input_tokens,
            outputTokens: editUsage.output_tokens,
            totalTokens: editUsage.total_tokens,
          },
        ]
      : undefined,
  };
}

// =============================================================================
// Vision analysis
// =============================================================================

const DESCRIBE_STYLE_PROMPT = `Describe the visual style of this image in a single dense paragraph. Focus ONLY on reproducible attributes: perspective/angle, line weight, shading style, color palette (list hex codes if possible), proportions, level of detail, shadow direction, background treatment, and overall art style (e.g. "flat vector", "pixel art", "watercolor"). Do NOT describe the subject matter or content — only the style. Be specific enough that another image generator could reproduce the exact same style for a different subject.`;

/**
 * Use a vision model to extract a concrete style description from a generated image.
 * Returns a text description of the visual style suitable for prompting subsequent generations.
 */
export async function describeImageStyle(b64Image: string): Promise<string> {
  const response = await retryWithBackoff(
    () =>
      openrouter.chat.completions.create({
        model: getDefaultOpenRouterImageModel(),
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: `data:image/png;base64,${b64Image}` },
              },
              { type: "text", text: DESCRIBE_STYLE_PROMPT },
            ],
          },
        ],
        max_tokens: 300,
        temperature: 0.2,
      }),
    { context: "OpenRouter vision style description" },
  );

  const text = response.choices[0]?.message?.content;
  if (!text) throw new Error("No text in style description response");
  return text.trim();
}

// =============================================================================
// OpenAI generation
// =============================================================================

/**
 * Generate an image using OpenAI's image generation API
 */
async function generateImageWithOpenAI(params: OpenAIImageParams): Promise<GenerateImageResponse> {
  const { prompt, model = "gpt-image-1.5", orientation = "square", quality = "low" } = params;

  const response = await openai.images.generate(
    {
      model,
      prompt,
      n: 1,
      quality,
      size: getSize("openai", orientation),
      output_format: "webp",
      output_compression: 75,
    },
    { timeout: IMAGE_REQUEST_TIMEOUT },
  );

  if (!response.data || response.data.length === 0) {
    throw new Error("No image data in response");
  }

  const imageData = response.data[0];

  // gpt-image-1.5 returns b64_json by default, DALL-E returns url
  if (!imageData?.b64_json && !imageData?.url) {
    throw new Error("No image data (b64_json or url) in response");
  }

  const responseUsage = response.usage;

  return {
    b64_json: imageData.b64_json,
    url: imageData.url,
    revisedPrompt: imageData.revised_prompt,
    usage: responseUsage
      ? [
          {
            modelKey: IMAGE_MODEL_KEYS.GPT_IMAGE_1_5,
            inputTokens: responseUsage.input_tokens,
            outputTokens: responseUsage.output_tokens,
            totalTokens: responseUsage.total_tokens,
          },
        ]
      : undefined,
  };
}
