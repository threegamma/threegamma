import { inngest } from "@fifth-door/background-jobs";
import { logger } from "@fifth-door/logger";
import { writeGameFiles } from "@fifth-door/loom-agent";
import type { GameManifestDb } from "@fifth-door/schemas";
import {
  CREATE_FROM_RULEBOOK_INPUT_SCHEMA,
  CREATE_GAME_INPUT_SCHEMA,
  DELETE_GAME_INPUT_SCHEMA,
  GAME_BY_SLUG_SCHEMA,
  GAME_SCHEMA,
  GAME_VERSION_SCHEMA,
  GAME_WITH_JOB_SCHEMA,
  GENERATE_MECHANICAL_SUGGESTIONS_INPUT_SCHEMA,
  GENERATE_REFINEMENT_QUESTIONS_INPUT_SCHEMA,
  GENERATE_REFINEMENT_QUESTIONS_OUTPUT_SCHEMA,
  GENERATE_THEME_SUGGESTIONS_INPUT_SCHEMA,
  GET_AVAILABLE_DAILY_DATES_INPUT_SCHEMA,
  GET_AVAILABLE_DAILY_DATES_RESPONSE_SCHEMA,
  REMIX_SUGGESTIONS_SCHEMA,
  START_SCREEN_CONFIG_SCHEMA,
} from "@fifth-door/schemas";
import { type S3Service, slack } from "@fifth-door/utils";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { throwUserFacingError } from "../errors";
import { ownsGame } from "../middleware";
import { generateRefinementQuestions } from "../services/RefinementQuestionService";

// Extract minPlayers/maxPlayers/playStyle/leaderboardMode/gameDescription from the manifest JSONB
export function withManifestFields<T extends { manifest: GameManifestDb }>(game: T) {
  return {
    ...game,
    minPlayers: game.manifest.minPlayers,
    maxPlayers: game.manifest.maxPlayers,
    playStyle: game.manifest.playStyle ?? "standard",
    leaderboardMode: game.manifest.leaderboardMode ?? null,
    gameDescription: game.manifest.description ?? null,
  };
}

// Helper function to add signed URLs for game cover image, owner avatar, and style reference
export async function withSignedUrls<
  T extends {
    coverImageUrl: string | null;
    ownerAvatarUrl?: string | null;
    styleReferenceUrl?: string | null;
  },
>(game: T, s3Service: S3Service): Promise<T> {
  const hasStyleRef = "styleReferenceUrl" in game;
  const [signedCoverUrl, signedAvatarUrl, signedStyleRefUrl] = await Promise.all([
    s3Service.signUrlIfS3(game.coverImageUrl),
    s3Service.signUrlIfS3(game.ownerAvatarUrl ?? null),
    hasStyleRef ? s3Service.signUrlIfS3(game.styleReferenceUrl ?? null) : Promise.resolve(null),
  ]);

  return {
    ...game,
    coverImageUrl: signedCoverUrl,
    ownerAvatarUrl: signedAvatarUrl,
    ...(hasStyleRef && { styleReferenceUrl: signedStyleRefUrl }),
  };
}

function normalizeStartScreenInstructions(input: { quickRules: string[]; winCondition: string }) {
  return {
    quickRules: input.quickRules
      .map((rule) => rule.trim())
      .filter(Boolean)
      .slice(0, 3),
    winCondition: input.winCondition.trim(),
  };
}

function getMergedManifestDescription(
  manifest: GameManifestDb,
  instructions: { quickRules: string[]; winCondition: string },
) {
  const existingDescription =
    manifest.description &&
    typeof manifest.description === "object" &&
    !Array.isArray(manifest.description)
      ? (manifest.description as Record<string, unknown>)
      : {};
  return {
    ...existingDescription,
    gameplay: instructions.quickRules,
    end: instructions.winCondition,
  };
}

export const router = baseRouter.router({
  games: baseRouter.router({
    list: protectedRouter.output(z.array(GAME_SCHEMA)).handler(async ({ context }) => {
      const games = await context.cradle.gameRepository.findAll();
      return await Promise.all(
        games.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
      );
    }),

    listPublished: protectedRouter
      .input(
        z
          .object({
            search: z.string().optional(),
            limit: z.number().default(20),
            offset: z.number().default(0),
          })
          .optional(),
      )
      .output(z.array(GAME_SCHEMA))
      .handler(async ({ input, context }) => {
        const games = await context.cradle.gameRepository.findPublished(input);
        return await Promise.all(
          games.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
        );
      }),

    listFeaturedGames: baseRouter
      .input(
        z
          .object({
            search: z.string().optional(),
            limit: z.number().default(20),
            offset: z.number().default(0),
          })
          .optional(),
      )
      .output(z.array(GAME_SCHEMA))
      .handler(async ({ input, context }) => {
        const games = await context.cradle.gameRepository.findRemixable(input);
        return await Promise.all(
          games.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
        );
      }),

    listCommunityGames: baseRouter
      .input(
        z
          .object({
            search: z.string().optional(),
            limit: z.number().default(20),
            offset: z.number().default(0),
          })
          .optional(),
      )
      .output(z.array(GAME_SCHEMA))
      .handler(async ({ input, context }) => {
        const games = await context.cradle.gameRepository.findCommunityGames(input);
        return await Promise.all(
          games.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
        );
      }),

    generateThemeSuggestions: baseRouter
      .input(GENERATE_THEME_SUGGESTIONS_INPUT_SCHEMA)
      .output(REMIX_SUGGESTIONS_SCHEMA)
      .handler(async ({ input, context }) => {
        await context.cradle.rateLimitService.checkIpRateLimit({
          key: "theme-suggestions",
          ip: context.clientIp,
          limit: 10,
          windowSeconds: 60,
        });
        return context.cradle.remixSuggestionService.generateThemeSuggestions(
          input.gameId,
          input.previousSuggestions,
        );
      }),

    generateMechanicalSuggestions: baseRouter
      .input(GENERATE_MECHANICAL_SUGGESTIONS_INPUT_SCHEMA)
      .output(REMIX_SUGGESTIONS_SCHEMA)
      .handler(async ({ input, context }) => {
        await context.cradle.rateLimitService.checkIpRateLimit({
          key: "mechanical-suggestions",
          ip: context.clientIp,
          limit: 10,
          windowSeconds: 60,
        });
        return context.cradle.remixSuggestionService.generateMechanicalSuggestions(
          input.gameId,
          input.selectedTheme,
        );
      }),

    generateRefinementQuestions: baseRouter
      .input(GENERATE_REFINEMENT_QUESTIONS_INPUT_SCHEMA)
      .output(GENERATE_REFINEMENT_QUESTIONS_OUTPUT_SCHEMA)
      .handler(async ({ input, context }) => {
        await context.cradle.rateLimitService.checkIpRateLimit({
          key: "refinement",
          ip: context.clientIp,
          limit: 10,
          windowSeconds: 60,
        });

        return generateRefinementQuestions(input.idea);
      }),

    listByOwner: baseRouter
      .input(
        z.object({
          ownerUserId: z.string(),
          search: z.string().optional(),
          limit: z.number().default(20),
          offset: z.number().default(0),
          status: z.enum(["unbuilt", "building", "built", "published"]).optional(),
        }),
      )
      .output(z.array(GAME_WITH_JOB_SCHEMA))
      .handler(async ({ input, context }) => {
        // Return empty array if no user (public route access)
        if (!context.user) {
          return [];
        }
        const { ownerUserId, ...options } = input;
        const games = await context.cradle.gameRepository.findByOwnerId(ownerUserId, options);
        return await Promise.all(
          games.map((game) => withSignedUrls(withManifestFields(game), context.cradle.s3Service)),
        );
      }),

    getBySlug: baseRouter
      .input(z.object({ slug: z.string() }))
      .output(GAME_BY_SLUG_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findBySlug(input.slug);
        if (!game) return null;
        const enriched = withManifestFields(game);
        const gameWithSignedUrls = await withSignedUrls(enriched, context.cradle.s3Service);
        return GAME_BY_SLUG_SCHEMA.parse(gameWithSignedUrls);
      }),

    getById: baseRouter
      .input(z.object({ id: z.number() }))
      .output(GAME_BY_SLUG_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.id);
        if (!game) return null;
        const enriched = withManifestFields(game);
        const gameWithSignedUrls = await withSignedUrls(enriched, context.cradle.s3Service);
        return GAME_BY_SLUG_SCHEMA.parse(gameWithSignedUrls);
      }),

    canRollback: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .output(z.object({ canRollback: z.boolean() }))
      .handler(async ({ input, context }) => {
        const canRollback = await context.cradle.gameVersionRepository.canRollback(input.gameId);
        return { canRollback };
      }),

    create: protectedRouter
      .input(CREATE_GAME_INPUT_SCHEMA)
      .output(z.object({ gameId: z.number() }))
      .handler(async ({ input, context }) => {
        // Add a random suffix to prevent slug collisions
        const baseSlug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const randomSuffix = Math.random().toString(36).substring(2, 8);
        const slug = `${baseSlug}-${randomSuffix}`;

        const game = await context.cradle.gameRepository.create({
          slug: slug,
          title: input.title,
          rulebook: input.rulebookContent || "",
          manifest: { minPlayers: 2, maxPlayers: 8, name: input.title },
          ownerUserId: context.user.id,
        });

        // If rulebook content provided, create a conversation with it
        if (input.rulebookContent) {
          await context.cradle.conversationRepository.create({
            gameId: game.id,
            content: input.rulebookContent,
            status: "completed",
            type: "rulebook",
          });
        }

        return { gameId: game.id };
      }),

    delete: protectedRouter.input(DELETE_GAME_INPUT_SCHEMA).handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.id);

      if (!game) {
        throw new Error("Game not found");
      }

      if (game.publishedGameVersionId != null) {
        throwUserFacingError("GAME_MUST_BE_UNPUBLISHED");
      }

      // Clear published version reference first to avoid FK constraint violation
      await context.cradle.gameRepository.clearPublishedGameVersion(input.id);

      // Delete related game versions
      await context.cradle.gameVersionRepository.deleteByGameId(input.id);

      // Delete the game itself
      await context.cradle.gameRepository.delete(input.id);

      return { success: true };
    }),

    createFromRulebook: protectedRouter
      .input(CREATE_FROM_RULEBOOK_INPUT_SCHEMA)
      .handler(async ({ input, context: _context }) => {
        // Trigger Inngest job for TDD game creation
        // Note: Game stays published while regenerating - new version will be created
        await inngest.send({
          name: "game/create-from-rulebook",
          data: {
            gameId: input.gameId,
            rulebookContent: input.rulebookContent,
          },
        });

        return {
          success: true,
          gameId: input.gameId,
          message: "Game generation started. This may take a few minutes...",
        };
      }),

    getGameVersionById: protectedRouter
      .input(z.object({ versionId: z.number() }))
      .output(
        z
          .object({
            id: z.number(),
            gameId: z.number(),
            version: z.number(),
            rulebook: z.string().nullable(),
          })
          .nullable(),
      )
      .handler(async ({ input, context }) => {
        const { versionId } = input;

        // Get the game version by ID (for matches that use version IDs)
        const gameVersion = await context.cradle.gameVersionRepository.findById(versionId);
        if (!gameVersion) {
          return null;
        }

        return {
          id: gameVersion.id,
          gameId: gameVersion.gameId,
          version: gameVersion.version,
          rulebook: gameVersion.rulebook || null,
        };
      }),

    getGameVersion: protectedRouter
      .input(z.object({ gameId: z.string() }))
      .output(
        z
          .object({
            id: z.number(),
            gameId: z.number(),
            version: z.number(),
            rulebook: z.string().nullable(),
          })
          .nullable(),
      )
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findBySlug(input.gameId);
        if (!game) {
          return null;
        }

        const gameVersion = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
          game.id,
        );
        if (!gameVersion) {
          return null;
        }

        return {
          id: gameVersion.id,
          gameId: gameVersion.gameId,
          version: gameVersion.version,
          rulebook: gameVersion.rulebook || null,
        };
      }),

    publish: protectedRouter
      .input(z.object({ gameId: z.string(), versionNumber: z.number().optional() }))
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const { gameId, versionNumber } = input;

        // Get the game by slug
        const game = await context.cradle.gameRepository.findBySlug(gameId);
        if (!game) {
          throw new Error("Game not found");
        }

        // Check if user owns the game (admins can publish any game)
        if (game.ownerUserId !== context.user.id && !context.user.admin) {
          throw new Error("You can only publish games that you own");
        }

        let targetGameVersion: { id: number; version: number };

        if (versionNumber !== undefined) {
          const found = await context.cradle.gameVersionRepository.findByGameIdAndVersion(
            game.id,
            versionNumber,
          );
          if (!found) {
            throw new Error(`Version ${versionNumber} not found`);
          }
          targetGameVersion = found;
        } else {
          if (game.status === "unbuilt" || game.status === "building") {
            throw new Error("Game must be built before it can be published");
          }

          const found = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
            game.id,
          );
          if (!found) {
            throw new Error("No game version found to publish");
          }
          targetGameVersion = found;
        }

        await context.cradle.gameRepository.transitionToPublished(game.id, targetGameVersion.id);

        return {
          success: true,
          message: `Game "${game.title}" published successfully as version ${targetGameVersion.version}`,
        };
      }),

    unpublish: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);

        if (!game) {
          throw new Error("Game not found");
        }

        // Admins can unpublish any game
        if (game.ownerUserId !== context.user.id && !context.user.admin) {
          throw new Error("You can only unpublish games that you own");
        }

        if (game.publishedGameVersionId == null) {
          throw new Error("Only published games can be unpublished");
        }

        await context.cradle.gameRepository.updatePublishedGameVersionId(input.gameId, null);
        await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
          remixable: false,
        });
        await context.cradle.database
          .updateTable("games")
          .set({ sentForRedditPublishing: false })
          .where("id", "=", input.gameId)
          .execute();

        return {
          success: true,
          message: `Game "${game.title}" unpublished. Active matches will continue using the published version.`,
        };
      }),

    sendForRedditPublishing: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) {
          throw new Error("Game not found");
        }

        if (game.ownerUserId !== context.user.id && !context.user.admin) {
          throw new Error("You can only manage games that you own");
        }

        if (!game.publishedGameVersionId) {
          throw new Error("Game must be published first");
        }

        if (game.sentForRedditPublishing) {
          return {
            success: true,
            message: `Game "${game.title}" is already pending Reddit publishing`,
          };
        }

        await context.cradle.database
          .updateTable("games")
          .set({ sentForRedditPublishing: true, updatedAt: new Date() })
          .where("id", "=", input.gameId)
          .execute();

        const publishedVersion = await context.cradle.gameVersionRepository.findById(
          game.publishedGameVersionId,
        );

        const redditVersion = game.redditPublishedGameVersionId
          ? await context.cradle.gameVersionRepository.findById(game.redditPublishedGameVersionId)
          : null;

        slack.notifyRedditPublishReady({
          gameTitle: game.title,
          gameSlug: game.slug,
          gameId: game.id,
          publishedByName: context.user.name,
          publishedByEmail: context.user.email,
          publishedVersionNumber: publishedVersion?.version ?? 0,
          redditVersionNumber: redditVersion?.version ?? null,
        });

        return {
          success: true,
          message: `Game "${game.title}" sent for Reddit publishing`,
        };
      }),

    getVersions: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .output(z.array(GAME_VERSION_SCHEMA))
      .handler(async ({ input, context }) => {
        const versions = await context.cradle.gameVersionRepository.findAllByGameId(input.gameId);
        return versions.map((v) => ({
          ...v,
          ancestorGameVersionIds: (v.ancestorGameVersionIds as number[] | null) ?? null,
        }));
      }),

    rollbackToVersion: protectedRouter
      .input(z.object({ gameId: z.number(), versionNumber: z.number() }))
      .output(z.object({ success: z.boolean(), message: z.string(), version: z.number() }))
      .handler(async ({ input, context }) => {
        const { gameId, versionNumber } = input;

        const game = await context.cradle.gameRepository.findById(gameId);
        if (!game) {
          throw new Error("Game not found");
        }
        if (game.ownerUserId !== context.user.id) {
          throw new Error("You can only rollback games that you own");
        }

        const restored = await context.cradle.gameVersionRepository.rollbackToVersion(
          gameId,
          versionNumber,
        );
        if (!restored) {
          throw new Error("Failed to rollback version");
        }

        // Resync sandbox with the restored version's files
        const conversation = await context.cradle.conversationRepository.findByGameId(gameId);
        if (conversation?.sandboxId) {
          try {
            const restoredVersion = await context.cradle.gameVersionRepository.findById(
              restored.id,
            );
            const files = restoredVersion?.files as Record<string, string> | null;
            if (files && Object.keys(files).length > 0) {
              const sandbox = await context.cradle.sandboxService.connectOrCreate(
                conversation.sandboxId,
              );
              await writeGameFiles(sandbox, files);
            }

            await context.cradle.loomMessageRepository.create({
              sessionId: conversation.id,
              role: "system",
              content: `Game files have been restored to version ${versionNumber}. The sandbox has been updated with the restored files.`,
              metadata: { isInternal: true },
            });
          } catch (err) {
            logger.warn("Failed to resync sandbox after rollback", {
              gameId,
              versionNumber,
              error: err instanceof Error ? err.message : String(err),
            });
          }
        }

        return {
          success: true,
          message: `Restored to version ${versionNumber}`,
          version: restored.version,
        };
      }),

    updateRulebook: protectedRouter
      .input(z.object({ gameId: z.number(), rulebook: z.string() }))
      .use(ownsGame, (input) => input.gameId)
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const { gameId, rulebook } = input;

        await context.cradle.gameRepository.updateRulebook(gameId, rulebook);

        return {
          success: true,
          message: "Rulebook updated successfully",
        };
      }),

    updateGameDetails: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          title: z.string().min(1, "Title is required"),
          subtitle: z.string(),
          estimatedDurationMinutes: z.number().nullable().optional(),
        }),
      )
      .use(ownsGame, (input) => input.gameId)
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const { gameId, title, subtitle, estimatedDurationMinutes } = input;

        await context.cradle.gameRepository.updateGameMetadata(gameId, {
          title,
          subtitle,
          ...(estimatedDurationMinutes !== undefined && { estimatedDurationMinutes }),
        });

        return {
          success: true,
          message: "Game details updated successfully",
        };
      }),

    updateStartScreenInstructions: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          quickRules: z.array(z.string()).max(3),
          winCondition: z.string(),
        }),
      )
      .use(ownsGame, (input) => input.gameId)
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) throwUserFacingError("GAME_NOT_FOUND");
        const instructions = normalizeStartScreenInstructions(input);
        const description = getMergedManifestDescription(game.manifest, instructions);

        await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
          manifest: {
            ...game.manifest,
            description,
          },
        });

        return {
          success: true,
          message: "Start screen instructions updated successfully",
        };
      }),

    updateStartScreenInstructionsAndConfig: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          quickRules: z.array(z.string()).max(3),
          winCondition: z.string(),
          config: START_SCREEN_CONFIG_SCHEMA,
        }),
      )
      .use(ownsGame, (input) => input.gameId)
      .output(z.object({ success: z.boolean(), message: z.string() }))
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) throwUserFacingError("GAME_NOT_FOUND");
        const instructions = normalizeStartScreenInstructions(input);
        const description = getMergedManifestDescription(game.manifest, instructions);
        const existingConfig =
          game.startScreenConfig &&
          typeof game.startScreenConfig === "object" &&
          !Array.isArray(game.startScreenConfig)
            ? (game.startScreenConfig as Record<string, unknown>)
            : {};

        await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
          manifest: {
            ...game.manifest,
            description,
          },
          startScreenConfig: {
            ...existingConfig,
            ...input.config,
          },
        });

        return {
          success: true,
          message: "Start screen instructions and config updated successfully",
        };
      }),

    updateStartScreenConfig: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          config: START_SCREEN_CONFIG_SCHEMA,
        }),
      )
      .use(ownsGame, (input) => input.gameId)
      .output(z.object({ success: z.boolean() }))
      .handler(async ({ input, context }) => {
        await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
          startScreenConfig: input.config,
        });
        return { success: true };
      }),

    generateCoverImageUploadUrl: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          contentType: z.string(),
        }),
      )
      .output(
        z.object({
          uploadUrl: z.string(),
          coverImageUrl: z.string(),
        }),
      )
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) {
          throw new Error(`Game with ID ${input.gameId} does not exist`);
        }

        // Check if user owns the game
        if (game.ownerUserId !== context.user.id) {
          throw new Error("You can only edit games that you own");
        }

        const extension = input.contentType.split("/")[1];
        const key = `games/${input.gameId}/cover.${extension}`;
        const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(
          key,
          input.contentType,
        );
        const coverImageUrl = context.cradle.s3Service.getAssetUrl(key);

        return {
          uploadUrl,
          coverImageUrl,
        };
      }),

    confirmCoverImageUpload: protectedRouter
      .input(
        z.object({
          gameId: z.number(),
          coverImageUrl: z.string(),
        }),
      )
      .output(
        z.object({
          success: z.boolean(),
          message: z.string(),
        }),
      )
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        if (!game) {
          throw new Error(`Game with ID ${input.gameId} does not exist`);
        }

        // Check if user owns the game
        if (game.ownerUserId !== context.user.id) {
          throw new Error("You can only edit games that you own");
        }

        await context.cradle.gameRepository.updateGameMetadata(input.gameId, {
          coverImageUrl: input.coverImageUrl,
        });

        return {
          success: true,
          message: "Cover image updated successfully",
        };
      }),

    // Get available dates for daily game content
    getAvailableDailyDates: protectedRouter
      .input(GET_AVAILABLE_DAILY_DATES_INPUT_SCHEMA)
      .output(GET_AVAILABLE_DAILY_DATES_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        // Get game with persistenceTables (only available via raw query)
        const game = await context.cradle.database
          .selectFrom("games")
          .select(["manifest", "persistenceTables"])
          .where("id", "=", input.gameId)
          .executeTakeFirst();

        if (!game || game.manifest.playStyle !== "daily") {
          return { dates: [] };
        }

        if (!game.persistenceTables || typeof game.persistenceTables !== "object") {
          return { dates: [] };
        }

        /**
         * Find first table with a "date" column
         *
         * This is a temporary convention based solution until we strengthen the daily
         * game definition schema.
         */
        const persistenceTables = game.persistenceTables as Record<string, unknown>;
        let contentTable: { tableName: string; columns: Array<{ name: string }> } | null = null;

        for (const table of Object.values(persistenceTables)) {
          if (table && typeof table === "object") {
            const tableObj = table as Record<string, unknown>;
            const columns = tableObj.columns as Array<{ name: string }> | undefined;

            if (columns?.some((col) => col.name === "date")) {
              contentTable = {
                tableName: tableObj.tableName as string,
                columns: columns,
              };
              break;
            }
          }
        }

        if (!contentTable) {
          return { dates: [] };
        }

        // Query for available dates
        const results = await context.cradle.database
          .selectFrom(contentTable.tableName as never)
          .select("date" as never)
          .orderBy("date" as never, "desc")
          .limit(30)
          .execute();

        return {
          dates: results.map((r) => (r as unknown as { date: string }).date),
        };
      }),

    signUrl: baseRouter
      .input(z.object({ url: z.string() }))
      .output(z.object({ signedUrl: z.string().nullable() }))
      .handler(async ({ input, context }) => {
        const signedUrl = await context.cradle.s3Service.signUrlIfS3(input.url);
        return { signedUrl };
      }),
  }),
});
