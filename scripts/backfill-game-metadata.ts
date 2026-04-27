/**
 * Backfill Game Metadata Script
 *
 * Generates AI descriptions and abstract cover art for existing remixable games.
 * Cover images are uploaded to S3 and stored as URLs in the database.
 *
 * Usage:
 *   # With direnv (recommended)
 *   bunx tsx scripts/backfill-game-metadata.ts [--dry-run]
 *
 *   # Without direnv - source environment variables first
 *   source .envrc && source .envrc.secrets && bunx tsx scripts/backfill-game-metadata.ts [--dry-run]
 *
 * Required environment variables:
 *   - DATABASE_URL (default: postgres://conduit:conduit@localhost:65432/conduit)
 *   - OPENAI_API_KEY (for image generation)
 *   - ANTHROPIC_API_KEY or OPENROUTER_API_KEY (for description generation)
 *   - AWS_REGION (default: us-east-1)
 *   - AWS_ACCESS_KEY_ID (for S3 uploads)
 *   - AWS_SECRET_ACCESS_KEY (for S3 uploads)
 *   - AWS_S3_BUCKET (S3 bucket name)
 */

import { createDatabase, GameRepository } from "@fifth-door/db";
import { createCompletion, generateImage, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { renderPrompt } from "@fifth-door/prompts";
import { S3Service } from "@fifth-door/utils";

interface GeneratedMetadata {
  description: string;
  imagePrompt: string;
}

const artStyleTypes: Record<string, string> = {
  "Realistic & Painterly":
    "Detailed, textured, and atmospheric — cinematic realism with natural lighting.",
  "Stylized & Graphic":
    "Bold, simplified, and shape-driven — clear silhouettes and limited color palettes.",
  "Futuristic & Sci-Fi":
    "High-tech, neon, and symmetrical — holographic or digital interface aesthetics.",
  "Conceptual & Symbolic": "Abstract, surreal, and thematic — uses metaphor and visual symbolism.",
  "Minimalist & Modern": "Clean, geometric, and refined — negative space with elegant simplicity.",
  "Fantasy & Mystical":
    "Ethereal, magical, and dreamlike — glowing elements and enchanted atmospheres.",
  "Retro & Vintage": "Nostalgic, grainy, and warm — classic poster art with aged texture.",
  "Dynamic & Energetic":
    "Motion-filled, vibrant, and explosive — dramatic angles and intense action.",
};

function getRandomArtStyle(): { name: string; description: string } {
  const styles = Object.entries(artStyleTypes);
  const randomIndex = Math.floor(Math.random() * styles.length);
  const [name, description] = styles[randomIndex];
  return { name, description };
}

async function generateDescription(
  gameTitle: string,
  rulebookContent: string,
): Promise<GeneratedMetadata> {
  logger.info(`Generating description for: ${gameTitle}`);

  const prompt = `You are analyzing a rulebook for the card game "${gameTitle}".

Based on the rulebook content below, generate:
1. A very concise description (10-15 words max) that captures the core mechanic or objective
2. A creative image prompt for abstract cover art that captures the game's theme, mood, and atmosphere (2-3 sentences)

Rulebook content:
${rulebookContent.substring(0, 4000)}

Respond in the following JSON format:
{
  "description": "your 10-15 word description here",
  "imagePrompt": "your creative image prompt here"
}`;

  const response = await createCompletion({
    model: MODELS.CLAUDE_4_5_HAIKU,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.7,
    maxTokens: 500,
  });

  // Get content from response message
  const content = response.message.content;

  // Extract JSON from response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`Failed to extract JSON from AI response: ${content}`);
  }

  const parsed = JSON.parse(jsonMatch[0]);
  return {
    description: parsed.description,
    imagePrompt: parsed.imagePrompt,
  };
}

async function generateCoverArt(
  gameId: number,
  gameName: string,
  description: string,
  s3Service: S3Service,
): Promise<string> {
  logger.info(`Generating cover art for: ${gameName}`);

  // Get a random art style
  const artStyle = getRandomArtStyle();
  logger.info(`Selected art style: ${artStyle.name}`);

  // Render the prompt using Handlebars template
  const fullPrompt = await renderPrompt("IMAGE_GENERATION", {
    gameName,
    description,
    artStyle: artStyle.description,
    isAsset: false,
  });

  // Generate the image using OpenAI
  const result = await generateImage({
    provider: "openai",
    prompt: fullPrompt,
    orientation: "portrait",
  });

  // Extract format for S3 key
  const key = s3Service.generateGameCoverKey(gameId, "webp");

  if (result.b64_json) {
    // Convert base64 to buffer and upload
    const buffer = Buffer.from(result.b64_json, "base64");
    const s3Url = await s3Service.uploadFile(key, buffer, "image/webp");
    logger.info(`Uploaded cover art to S3: ${s3Url}`);
    return s3Url;
  }

  if (result.url) {
    // Download from URL and upload to S3
    const s3Url = await s3Service.downloadAndUpload(result.url, key, "image/webp");
    logger.info(`Downloaded and uploaded cover art to S3: ${s3Url}`);
    return s3Url;
  }

  throw new Error("No image data returned from generation");
}

async function backfillGames(dryRun = false) {
  logger.info("Starting game metadata backfill...");
  logger.info(`Dry run mode: ${dryRun}`);

  // Set up database connection
  const connectionString =
    process.env.DATABASE_URL || "postgres://conduit:conduit@localhost:65432/conduit";
  const database = createDatabase(connectionString);
  const gameRepository = new GameRepository(database);

  // Set up S3 service
  const s3Service = new S3Service({
    region: process.env.AWS_REGION || "us-east-1",
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
    bucket: process.env.AWS_S3_BUCKET || "",
  });

  // Get all remixable games
  const games = await gameRepository.findRemixable();
  logger.info(`Found ${games.length} remixable games`);

  for (const game of games) {
    try {
      logger.info(`\n=== Processing: ${game.title} ===`);

      // // Skip if already has description and coverImageUrl
      // if (game.description && game.coverImageUrl) {
      //   logger.info(`Skipping ${game.title} - already has metadata`);
      //   continue;
      // }

      // Generate description and image prompt
      const metadata = await generateDescription(game.title, game.rulebook);
      logger.info(`Generated description: ${metadata.description}`);
      logger.info(`Generated image prompt: ${metadata.imagePrompt}`);

      // Generate cover art and upload to S3
      const coverImageUrl = await generateCoverArt(
        game.id,
        game.title,
        metadata.imagePrompt,
        s3Service,
      );
      logger.info(`Generated and uploaded cover art: ${coverImageUrl}`);

      if (dryRun) {
        logger.info(`[DRY RUN] Would update ${game.title} with:`);
        logger.info(`  Description: ${metadata.description}`);
        logger.info(`  Cover Image URL: ${coverImageUrl}`);
      } else {
        // Update the game
        await gameRepository.updateGameMetadata(game.id, {
          description: metadata.description,
          coverImageUrl,
        });
        logger.info(`✅ Successfully updated ${game.title}`);
      }
    } catch (error) {
      logger.error(`❌ Failed to process ${game.title}:`, {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      // Continue with next game
    }
  }

  logger.info("\n=== Backfill complete ===");

  // Close database connection
  await database.destroy();
}

// Parse command line arguments
const dryRun = process.argv.includes("--dry-run");

// Run the backfill
backfillGames(dryRun)
  .then(() => {
    logger.info("Script completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    logger.error("Script failed:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    process.exit(1);
  });
