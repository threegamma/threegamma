import { generateImage } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { throwUserFacingError } from "../errors";

interface GenerateAvatarParams {
  username: string;
  customDescription?: string;
  artStyle: string;
}

export class AvatarGenerationService {
  async generateAvatar(params: GenerateAvatarParams): Promise<{
    b64_json: string;
  }> {
    const description = params.customDescription
      ? `Character portrait for "${params.username}". ${params.customDescription}`
      : this.createAvatarDescription(params.username);

    const prompt = `${description}\n\n${params.artStyle}\n\n- No logos, no watermarks, no text`;

    logger.info(`🎨 Generating avatar for: ${params.username}`);
    logger.info(`📝 Description: ${description}`);

    try {
      const result = await generateImage({
        provider: "imagen",
        prompt,
        orientation: "square",
        quality: "low",
      });

      if (!result.b64_json) {
        throw new Error("No base64 image data returned from image generation");
      }

      logger.info(`✅ Avatar generated successfully`);
      if (result.revisedPrompt) {
        logger.info(`📝 Revised prompt: ${result.revisedPrompt}`);
      }

      return {
        b64_json: result.b64_json,
      };
    } catch (error) {
      logger.error("Failed to generate avatar:", error);

      // Check for moderation_blocked error code from OpenAI
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "moderation_blocked"
      ) {
        throwUserFacingError("AVATAR_MODERATION_BLOCKED");
      }

      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Avatar generation failed: ${errorMessage}`);
    }
  }

  private createAvatarDescription(username: string): string {
    // Extract adjective and noun from username if in format "adjective-noun-number"
    const parts = username.split("-");
    const adjective = parts[0] || "mysterious";
    const noun = parts[1] || "adventurer";

    // Create a fantasy-themed description inspired by the username
    const descriptions = [
      `A ${adjective} ${noun} character portrait`,
      `Fantasy ${adjective} ${noun} avatar`,
      `${adjective} ${noun} character portrait`,
      `Portrait of a ${adjective} ${noun}`,
      `${adjective} ${noun} character`,
    ];

    // Select a random description variation
    return descriptions[Math.floor(Math.random() * descriptions.length)];
  }
}
