import { generateImage, generateTransparentImage } from "@fifth-door/inference";
import { renderPrompt } from "@fifth-door/prompts";

interface ExecuteAssetGenerationParams {
  description: string;
  artStyle?: string;
  gameName: string;
  styleReferenceBase64?: string;
  transparent?: boolean;
}

interface ExecuteAssetGenerationResult {
  b64_json?: string;
  url?: string;
  revisedPrompt?: string;
}

/**
 * Execute asset generation for a game asset using Nano Banana Pro via OpenRouter.
 * Uses style reference when provided for visual consistency.
 * @returns Object containing base64 image data
 */
export async function executeAssetGeneration(
  params: ExecuteAssetGenerationParams,
): Promise<ExecuteAssetGenerationResult> {
  const { description, artStyle, styleReferenceBase64, transparent } = params;

  const fullPrompt = await renderPrompt("IMAGE_GENERATION", {
    description: description.trim(),
    artStyle: artStyle?.trim(),
    isAsset: true,
    noText: true,
  });

  let result: { b64_json?: string; url?: string; revisedPrompt?: string };

  if (transparent) {
    result = await generateTransparentImage({
      prompt: fullPrompt,
      referenceImage: styleReferenceBase64,
      provider: "openrouter",
    });
  } else {
    result = await generateImage({
      provider: "openrouter",
      referenceImage: styleReferenceBase64,
      prompt: fullPrompt,
      orientation: "portrait",
    });
  }

  return {
    b64_json: result.b64_json,
    url: result.url,
    revisedPrompt: result.revisedPrompt,
  };
}
