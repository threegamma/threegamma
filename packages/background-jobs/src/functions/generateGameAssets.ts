import { logger } from "@fifth-door/logger";
import { extractS3Key, isS3Url, S3Service } from "@fifth-door/utils";
import { inngest } from "../client";
import { container } from "../container";
import { executeAssetGeneration } from "../executeAssetGeneration";
import { executeCoverImageGeneration } from "../executeCoverImageGeneration";

function extractChromeColor(files: Record<string, string>): string | undefined {
  const cssPath = Object.keys(files).find((p) => p.endsWith("client/styles.css"));
  if (!cssPath) return undefined;
  const css = files[cssPath];
  const chromeMatch = css.match(/--game-chrome:\s*([^;]+)/);
  if (chromeMatch) return chromeMatch[1].trim();
  const primaryMatch = css.match(/--game-primary:\s*([^;]+)/);
  if (primaryMatch) return primaryMatch[1].trim();
  const headerMatch = css.match(/--game-header:\s*([^;]+)/);
  if (headerMatch) return headerMatch[1].trim();
  return undefined;
}

// Create S3 service instance
const s3Service = new S3Service({
  region: process.env.AWS_REGION || "us-east-1",
  accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  bucket: process.env.AWS_S3_BUCKET || "",
});

interface AssetToGenerate {
  slug: string;
  description: string;
  artStyle?: string;
  transparent?: boolean;
}

interface AssetGenerationEventData {
  gameId: number;
  jobId: number;
  assets: AssetToGenerate[];
  generateCoverImage?: boolean;
  coverImageArtStyle?: string;
}

interface AssetResult {
  slug: string;
  url?: string;
  error?: string;
  success: boolean;
}

export const generateGameAssets = inngest.createFunction(
  {
    id: "generate-game-assets",
    name: "Generate Game Assets using AI",
    timeouts: {
      start: "30s",
    },
  },
  { event: "game.assets.generate" },
  async ({ event, step }) => {
    const {
      gameId,
      jobId,
      assets,
      generateCoverImage,
      coverImageArtStyle,
    }: AssetGenerationEventData = event.data;

    logger.info(`🎨 Starting asset generation for gameId: ${gameId}, ${assets.length} assets`);

    const {
      assetRepository,
      gameRepository,
      gameVersionRepository,
      jobRepository,
      redisStateStore,
    } = container.cradle;

    try {
      // Helper to update job status
      const updateJobStatus = async (
        status: string,
        currentStep: string,
        progress: number,
        error?: string,
      ) => {
        if (jobId) {
          logger.info(`📊 Updating job ${jobId}: ${status} - ${currentStep} (${progress}%)`);
          await jobRepository.update(jobId, {
            status,
            currentStep,
            progress,
            error,
            completedAt: status === "completed" || status === "failed" ? new Date() : undefined,
          });
        }
      };

      // Step 1: Validate game exists and get game version
      const gameInfo = await step.run("validate-game", async () => {
        await updateJobStatus("running", "Validating game", 5);

        const game = await gameRepository.findById(gameId);
        if (!game) {
          throw new Error(`Game with ID ${gameId} does not exist`);
        }

        const latestVersion = await gameVersionRepository.findLatestActiveByGameId(gameId);
        if (!latestVersion) {
          throw new Error("Game has no active version");
        }

        logger.info(`✅ Game validated: ${game.title} (version ${latestVersion.id})`);

        const files = (latestVersion.files as Record<string, string> | null) ?? {};
        const chromeColor = extractChromeColor(files);

        if (chromeColor) {
          await gameRepository.updateGameMetadata(gameId, { chromeColor });
        }

        return {
          game,
          gameVersionId: latestVersion.id,
          chromeColor,
        };
      });

      // Step 2: Generate all assets and cover image in parallel
      const results = await step.run("generate-assets", async () => {
        const totalItems = assets.length + (generateCoverImage ? 1 : 0);
        await updateJobStatus("running", `Generating ${totalItems} images`, 10);

        let styleReferenceBase64: string | undefined;
        const styleUrl = gameInfo.game.styleReferenceUrl;
        if (styleUrl && isS3Url(styleUrl)) {
          const dataUrl = await s3Service.downloadAsDataUrl(extractS3Key(styleUrl));
          styleReferenceBase64 = dataUrl?.replace(/^data:[^;]+;base64,/, "");
        }

        // Build array of generation tasks
        const assetTasks = assets.map(async (asset, index): Promise<AssetResult> => {
          const assetNum = index + 1;

          try {
            logger.info(`🎨 [${assetNum}/${totalItems}] Generating: ${asset.slug}`);

            const transparent = asset.transparent ?? false;
            const imageResult = await executeAssetGeneration({
              gameName: gameInfo.game.title,
              description: asset.description,
              artStyle: asset.artStyle,
              styleReferenceBase64,
              transparent,
            });

            logger.info(`✅ [${assetNum}/${totalItems}] Generated image data`);

            // Transparent assets use PNG
            const usePng = transparent;
            const extension = usePng ? "png" : "webp";
            const mimeType = usePng ? "image/png" : "image/webp";
            const key = s3Service.generateVersionedAssetKey(gameId, asset.slug, extension);

            let s3Url: string;
            if (imageResult.b64_json) {
              const buffer = Buffer.from(imageResult.b64_json, "base64");
              s3Url = await s3Service.uploadFile(key, buffer, mimeType);
              logger.info(
                `✅ [${assetNum}/${totalItems}] Uploaded base64 ${extension} image to S3`,
              );
            } else if (imageResult.url) {
              s3Url = await s3Service.downloadAndUpload(imageResult.url, key, mimeType);
              logger.info(
                `✅ [${assetNum}/${totalItems}] Downloaded and uploaded ${extension} image to S3`,
              );
            } else {
              throw new Error("No image data (b64_json or url) in generation result");
            }

            await assetRepository.createAsset(
              gameId,
              gameInfo.gameVersionId,
              asset.slug,
              s3Url,
              mimeType,
              "image",
              "in_game",
              transparent,
            );

            // Invalidate the signed URL cache for this asset
            const cacheKey = `signed-url:${key}`;
            await redisStateStore.del(cacheKey);

            logger.info(`✅ [${assetNum}/${totalItems}] Saved to database: ${asset.slug}`);

            return {
              slug: asset.slug,
              url: s3Url,
              success: true,
            };
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            logger.error(`❌ [${assetNum}/${totalItems}] Failed to generate ${asset.slug}:`, error);

            return {
              slug: asset.slug,
              error: errorMessage,
              success: false,
            };
          }
        });

        // Add cover image task if requested (runs in parallel with assets)
        const coverImageTask = generateCoverImage
          ? (async (): Promise<AssetResult> => {
              const coverNum = assets.length + 1;
              logger.info(`🖼️ [${coverNum}/${totalItems}] Generating cover image`);

              try {
                const coverDescription = gameInfo.game.subtitle
                  ? `A captivating cover image representing: ${gameInfo.game.subtitle}`
                  : `A captivating cover image for the game "${gameInfo.game.title}"`;

                const imageResult = await executeCoverImageGeneration({
                  gameName: gameInfo.game.title,
                  description: coverDescription,
                  artStyle: coverImageArtStyle,
                  chromeColor: gameInfo.chromeColor,
                });

                let coverUrl: string | undefined;
                if (imageResult.b64_json) {
                  const key = `games/${gameId}/cover.webp`;
                  const buffer = Buffer.from(imageResult.b64_json, "base64");
                  coverUrl = await s3Service.uploadFile(key, buffer, "image/webp");
                } else if (imageResult.url) {
                  const key = `games/${gameId}/cover.webp`;
                  coverUrl = await s3Service.downloadAndUpload(imageResult.url, key, "image/webp");
                }

                if (coverUrl) {
                  await gameRepository.updateGameMetadata(gameId, { coverImageUrl: coverUrl });
                  logger.info(`✅ [${coverNum}/${totalItems}] Cover image saved`);

                  return { slug: "_cover", url: coverUrl, success: true };
                }

                return { slug: "_cover", error: "No image data returned", success: false };
              } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                logger.error(
                  `❌ [${coverNum}/${totalItems}] Failed to generate cover image:`,
                  error,
                );
                return { slug: "_cover", error: errorMessage, success: false };
              }
            })()
          : null;

        // Run all tasks in parallel
        const allTasks = coverImageTask ? [...assetTasks, coverImageTask] : assetTasks;
        const settledResults = await Promise.allSettled(allTasks);

        // Process results (filter out cover image from asset results)
        const finalResults: AssetResult[] = settledResults
          .map((result) => {
            if (result.status === "fulfilled") {
              return result.value;
            }
            return {
              slug: "unknown",
              error: result.reason instanceof Error ? result.reason.message : String(result.reason),
              success: false,
            };
          })
          .filter((r) => r.slug !== "_cover");

        return finalResults;
      });

      // Step 3: Finalize and broadcast completion
      await step.run("finalize", async () => {
        const succeeded = results.filter((r) => r.success).length;
        const failed = results.filter((r) => !r.success).length;

        logger.info(`✅ Asset generation complete: ${succeeded} succeeded, ${failed} failed`);

        // Update job with final results
        await jobRepository.update(jobId, {
          status: failed === assets.length ? "failed" : "completed",
          currentStep: `Completed: ${succeeded} succeeded, ${failed} failed`,
          progress: 100,
          completedAt: new Date(),
          result: {
            generated: succeeded,
            failed,
            assets: results,
          },
        });

        return {
          gameId,
          total: assets.length,
          succeeded,
          failed,
          results,
        };
      });

      return results;
    } catch (error) {
      logger.error(`❌ Error in asset generation for gameId ${gameId}:`, error);

      // Update job status to failed
      if (jobId) {
        await jobRepository.update(jobId, {
          status: "failed",
          currentStep: "Generation failed",
          progress: 0,
          error: error instanceof Error ? error.message : String(error),
          completedAt: new Date(),
        });
      }

      throw error;
    }
  },
);
