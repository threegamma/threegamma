import { inngest } from "@fifth-door/background-jobs";
import { logger } from "@fifth-door/logger";
import { LoomCompiler, listExampleGames } from "@fifth-door/loom/compiler";
import {
  type AssetType,
  CONFIRM_UPLOAD_INPUT_SCHEMA,
  CONFIRM_UPLOAD_RESPONSE_SCHEMA,
  DELETE_ASSET_INPUT_SCHEMA,
  DELETE_ASSET_RESPONSE_SCHEMA,
  type GameAssetsStatus,
  GENERATE_ASSETS_INPUT_SCHEMA,
  GENERATE_ASSETS_RESPONSE_SCHEMA,
  GENERATE_UPLOAD_URL_INPUT_SCHEMA,
  GENERATE_UPLOAD_URL_RESPONSE_SCHEMA,
  GET_ACTIVE_ASSET_JOB_INPUT_SCHEMA,
  GET_ACTIVE_ASSET_JOB_RESPONSE_SCHEMA,
  GET_ASSETS_FOR_GAME_INPUT_SCHEMA,
  GET_ASSETS_FOR_GAME_RESPONSE_SCHEMA,
} from "@fifth-door/schemas";
import { protectedRouter } from "../context";
import {
  getPrefabImageSlugs,
  getPrefabSoundSlugs,
  invalidateAssetCache,
  resolveLoomAssets,
} from "../services/LoomAssetResolver";

export const router = protectedRouter.router({
  assets: protectedRouter.router({
    getAssetsForGame: protectedRouter
      .input(GET_ASSETS_FOR_GAME_INPUT_SCHEMA)
      .output(GET_ASSETS_FOR_GAME_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const { gameVersionId } = input;

        // Get game version to access code/files
        const gameVersion = await context.cradle.gameVersionRepository.findById(gameVersionId);
        if (!gameVersion) {
          return {
            requiredSlugs: [],
            requiredAssetTypes: {},
            assets: [],
            assetSets: [],
            gameAssetsStatus: "not_defined" as GameAssetsStatus,
          };
        }

        const requiredSlugs = new Set<string>();
        const assetTypes = new Map<string, AssetType>();
        let gameAssetsStatus: GameAssetsStatus = "not_defined";
        const manifestAssetSets: string[] = [];

        const files = gameVersion.files as Record<string, string> | null;

        if (gameVersion.seeded && (!files || Object.keys(files).length === 0)) {
          const game = await context.cradle.gameRepository.findById(gameVersion.gameId);
          if (!game) {
            return {
              requiredSlugs: [],
              requiredAssetTypes: {},
              assets: [],
              assetSets: [],
              gameAssetsStatus: "not_defined" as GameAssetsStatus,
            };
          }

          try {
            const exampleGames = await listExampleGames();
            const exampleSlug = game.slug.replace(/^loom-/, "");
            const exampleGame = exampleGames.find((g) => g.slug === exampleSlug);

            if (exampleGame) {
              if (exampleGame.assetSets && exampleGame.assetSets.length > 0) {
                manifestAssetSets.push(...exampleGame.assetSets);
                gameAssetsStatus = "has_assets";
              } else {
                gameAssetsStatus = "empty";
              }
            } else {
              logger.warn("[ASSETS] Example game not found in filesystem", {
                dbSlug: game.slug,
                exampleSlug,
              });
              gameAssetsStatus = "not_defined";
            }
          } catch (error) {
            logger.error("[ASSETS] Error loading example games:", error);
            gameAssetsStatus = "not_defined";
          }
        } else if (files && Object.keys(files).length > 0) {
          try {
            const compiler = new LoomCompiler();
            const compileResult = await compiler.compile({ files });
            const manifest = compileResult.game.manifest;

            if (manifest.assets) {
              if (manifest.assets.sets) {
                manifestAssetSets.push(...manifest.assets.sets);
              }

              if (manifest.assets.images) {
                for (const slug of Object.keys(manifest.assets.images)) {
                  requiredSlugs.add(slug);
                  assetTypes.set(slug, "image");
                }
              }

              if (manifest.assets.icons) {
                for (const slug of Object.keys(manifest.assets.icons)) {
                  requiredSlugs.add(slug);
                  assetTypes.set(slug, "image");
                }
              }

              if (manifest.assets.sounds) {
                for (const slug of Object.keys(manifest.assets.sounds)) {
                  requiredSlugs.add(slug);
                  assetTypes.set(slug, "sound");
                }
              }

              gameAssetsStatus =
                requiredSlugs.size === 0 && manifestAssetSets.length === 0 ? "empty" : "has_assets";
            }
          } catch (error) {
            logger.error("[ASSETS] Error extracting assets from Loom manifest:", error);
          }
        }

        const gameAssets =
          await context.cradle.assetRepository.getAssetsForGameVersion(gameVersionId);

        // Generate signed URLs for game-specific assets
        const gameAssetsWithSignedUrls = await Promise.all(
          gameAssets.map(async (asset) => {
            const urlParts = asset.url.split("/");
            const key = urlParts.slice(3).join("/");
            const signedUrl = await context.cradle.s3Service.generateSignedDownloadUrl(key, 3600);

            return {
              ...asset,
              url: signedUrl,
            };
          }),
        );

        let assetSetsWithSignedUrls: Array<{
          id: number;
          name: string;
          items: Array<{ slug: string; signedUrl: string }>;
        }> = [];

        if (manifestAssetSets.length > 0) {
          const prefabAssets = await resolveLoomAssets(
            { s3Service: context.cradle.s3Service, redis: context.cradle.redis },
            manifestAssetSets,
          );

          // Filter out sound assets — they are not user-manageable
          const soundSlugs = getPrefabSoundSlugs(manifestAssetSets);

          const assetsBySet = new Map<string, Array<{ slug: string; signedUrl: string }>>();
          const resolvedSlugs = new Set<string>();
          for (const [slug, url] of Object.entries(prefabAssets)) {
            if (url.startsWith("emoji:")) continue;
            if (soundSlugs.has(slug)) continue;

            const setName = manifestAssetSets[0];
            if (!assetsBySet.has(setName)) {
              assetsBySet.set(setName, []);
            }
            assetsBySet.get(setName)!.push({ slug, signedUrl: url });
            resolvedSlugs.add(slug);
          }

          // Include prefab image slugs that have no S3 file (e.g., card-back)
          // so they appear as customizable empty slots in the asset management UI
          const allPrefabImageSlugs = getPrefabImageSlugs(manifestAssetSets);
          for (const slug of allPrefabImageSlugs) {
            if (resolvedSlugs.has(slug)) continue;
            const setName = manifestAssetSets[0];
            if (!assetsBySet.has(setName)) {
              assetsBySet.set(setName, []);
            }
            assetsBySet.get(setName)!.push({ slug, signedUrl: "" });
          }

          assetSetsWithSignedUrls = manifestAssetSets.map((setName, index) => ({
            id: index + 1,
            name: setName,
            items: assetsBySet.get(setName) || [],
          }));
        }

        return {
          requiredSlugs: Array.from(requiredSlugs),
          requiredAssetTypes: Object.fromEntries(assetTypes),
          assets: gameAssetsWithSignedUrls,
          assetSets: assetSetsWithSignedUrls,
          gameAssetsStatus,
        };
      }),

    generateUploadUrl: protectedRouter
      .input(GENERATE_UPLOAD_URL_INPUT_SCHEMA)
      .output(GENERATE_UPLOAD_URL_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) {
          throw new Error(`Game with ID ${input.gameId} does not exist`);
        }

        let gameVersionId: number;
        const latestVersion = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
          input.gameId,
        );

        if (!latestVersion) {
          throw new Error("Game has no versions. Generate the game first.");
        }

        if (game.publishedGameVersionId === latestVersion.id) {
          const newVersion = await context.cradle.gameVersionRepository.createNextVersion(
            input.gameId,
            {
              files: latestVersion.files as Record<string, string> | null,
              engine: latestVersion.engine,
              rulebook: latestVersion.rulebook,
              sdkVersion: latestVersion.sdkVersion,
            },
            true,
          );

          if (!newVersion) {
            throw new Error("Failed to create new game version");
          }

          gameVersionId = newVersion.id;

          await context.cradle.gameRepository.transitionToBuilt(input.gameId);
        } else {
          gameVersionId = latestVersion.id;
        }

        const extension = input.contentType.split("/")[1];
        const key = context.cradle.s3Service.generateVersionedAssetKey(
          input.gameId,
          input.slug,
          extension,
        );
        const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(
          key,
          input.contentType,
        );
        const assetUrl = context.cradle.s3Service.getAssetUrl(key);

        return {
          uploadUrl,
          assetUrl,
          gameVersionId,
        };
      }),

    confirmUpload: protectedRouter
      .input(CONFIRM_UPLOAD_INPUT_SCHEMA)
      .output(CONFIRM_UPLOAD_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const existingAsset = await context.cradle.assetRepository.findBySlug(
          input.gameId,
          input.slug,
        );

        if (existingAsset) {
          await context.cradle.assetRepository.deleteAsset(existingAsset.id);
        }

        // Determine asset type from mime type
        const assetType: AssetType = input.mimeType.startsWith("audio/") ? "sound" : "image";

        const asset = await context.cradle.assetRepository.createAsset(
          input.gameId,
          input.gameVersionId,
          input.slug,
          input.url,
          input.mimeType,
          assetType,
          input.category ?? "in_game",
        );

        // Invalidate the signed URL cache for this asset
        const urlParts = input.url.split("/");
        const s3Key = urlParts.slice(3).join("/");
        await invalidateAssetCache(context.cradle.redis, s3Key);

        return {
          success: true,
          asset,
        };
      }),

    delete: protectedRouter
      .input(DELETE_ASSET_INPUT_SCHEMA)
      .output(DELETE_ASSET_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const asset = await context.cradle.assetRepository.findById(input.assetId);

        if (!asset) {
          throw new Error(`Asset with ID ${input.assetId} does not exist`);
        }

        const urlParts = asset.url.split("/");
        const key = urlParts.slice(3).join("/");

        await context.cradle.s3Service.deleteAsset(key);
        await context.cradle.assetRepository.deleteAsset(input.assetId);

        return {
          success: true,
          message: "Asset deleted successfully",
        };
      }),

    generateAssets: protectedRouter
      .input(GENERATE_ASSETS_INPUT_SCHEMA)
      .output(GENERATE_ASSETS_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const { gameId, assets, generateCoverImage, coverImageArtStyle } = input;

        // Validate that the game exists
        const game = await context.cradle.gameRepository.findById(gameId);
        if (!game) {
          throw new Error(`Game with ID ${gameId} does not exist`);
        }

        // Create job record
        const job = await context.cradle.jobRepository.create({
          type: "asset-generation",
          status: "pending",
          gameId,
          currentStep: "initializing",
          progress: 0,
        });

        // Send event to Inngest to start asset generation
        await inngest.send({
          name: "game.assets.generate",
          data: {
            gameId,
            jobId: job.id,
            assets,
            generateCoverImage,
            coverImageArtStyle,
          },
        });

        logger.info(
          `Asset generation started for game ${gameId}: ${assets.length} assets${generateCoverImage ? " + cover image" : ""}`,
        );

        return {
          jobId: job.id,
          message: `Started generating ${assets.length} asset${assets.length > 1 ? "s" : ""}${generateCoverImage ? " and cover image" : ""}`,
          totalAssets: assets.length,
        };
      }),

    getActiveAssetJob: protectedRouter
      .input(GET_ACTIVE_ASSET_JOB_INPUT_SCHEMA)
      .output(GET_ACTIVE_ASSET_JOB_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const { gameId } = input;

        // Find active asset-generation jobs for this game
        const activeJobs = await context.cradle.jobRepository.findActiveJobsByGameId(gameId, [
          "asset-generation",
        ]);

        if (activeJobs.length === 0) {
          return null;
        }

        // Return the most recent active job
        const job = activeJobs[0];
        return {
          id: job.id,
          status: job.status,
          createdAt: job.createdAt.toISOString(),
          progress: job.progress,
        };
      }),
  }),
});
