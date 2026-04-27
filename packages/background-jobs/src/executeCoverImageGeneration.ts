import { generateImage } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { renderPrompt } from "@fifth-door/prompts";

type ImageQuality = "low" | "medium" | "high";

interface ExecuteCoverImageGenerationParams {
  description: string;
  artStyle?: string;
  gameName: string;
  quality?: ImageQuality;
  chromeColor?: string;
}

interface ExecuteCoverImageGenerationResult {
  b64_json?: string;
  url?: string;
  revisedPrompt?: string;
}

/**
 * Execute cover image generation for a game
 * Constructs the full prompt from a description and generates the image using OpenAI
 * Uses square (1:1 aspect ratio) for cover images to fit GameCard display
 * @returns Object containing base64 image data
 */
export async function executeCoverImageGeneration(
  params: ExecuteCoverImageGenerationParams,
): Promise<ExecuteCoverImageGenerationResult> {
  const { description, artStyle, gameName, quality = "medium", chromeColor } = params;

  const fullPrompt = await renderPrompt("IMAGE_GENERATION", {
    gameName: gameName,
    description: description.trim(),
    artStyle: artStyle?.trim(),
    isAsset: false,
    chromeColor,
  });

  logger.info(`🎨 Generating cover image for: ${gameName}`);
  logger.info(`📝 Prompt length: ${fullPrompt.length} chars, quality: ${quality}`);

  const result = await generateImage({
    provider: "openai",
    prompt: fullPrompt,
    orientation: "square",
    quality,
  });

  logger.info(`✅ Cover image generated successfully`);
  if (result.revisedPrompt) {
    logger.info(`📝 Revised prompt: ${result.revisedPrompt}`);
  }

  return {
    b64_json: result.b64_json,
    url: result.url,
    revisedPrompt: result.revisedPrompt,
  };
}
