import { inngest } from "@fifth-door/background-jobs";
import { SYSTEM_OWNER_ID } from "@fifth-door/db";
import type {
  ConversationMetadata,
  LoomFeedbackRepository,
  LoomMessageRepository,
} from "@fifth-door/db/repositories";
import { type ConversationMessage, createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import {
  DEFAULT_LOOM_AGENT_EFFORT,
  DEFAULT_LOOM_AGENT_MODEL_KEY,
  formatMigrationMessage,
  getChangelogBetween,
  type LeaderboardMode,
  LOOM_AGENT_EFFORT_LEVELS,
  LOOM_AGENT_MODEL_KEYS,
  type PlayStyle,
} from "@fifth-door/loom";
import {
  listExampleGames as discoverExampleGames,
  getExampleGameAssets,
  isExampleGame,
} from "@fifth-door/loom/compiler";
import { formatServiceError, type ServiceError } from "@fifth-door/loom/services";
import {
  buildPrompt,
  getLoomSdkVersion,
  setupLoomSandbox,
  writeGameFiles,
} from "@fifth-door/loom-agent";
import {
  BUILD_STAGE_SCHEMA,
  type BuildStage,
  GAME_DESCRIPTION_SCHEMA,
  GAME_STATUS_SCHEMA,
  type GameDescription,
  type GameStatus,
  LOOM_MESSAGE_IMAGE_SCHEMA,
  QUESTION_SCHEMA,
  QUESTIONS_DATA_SCHEMA,
  type Question,
  SEND_LOOM_MESSAGE_INPUT_SCHEMA,
  START_SCREEN_CONFIG_SCHEMA,
} from "@fifth-door/schemas";
import {
  generateBotUsername,
  generateRandomUsername,
  getDailyGameTargetDate,
  slack,
} from "@fifth-door/utils";
import { ORPCError } from "@orpc/server";
import { sql } from "kysely";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { triggerBotTurnIfNeeded } from "../lib/botHelpers";
import { canAccessLoomSession, requireAdmin } from "../middleware/ownership";
import { resolveLoomAssets } from "../services/LoomAssetResolver";
import {
  createGame,
  createMatchWithLobby,
  getDefaultPlayerCount,
  getPlayableLoomVersion,
  UNTITLED_GAME_TITLE,
} from "../services/LoomMatchService";
import { aggregateLoomSessionUsage } from "../utils/aggregateLoomSessionUsage";
import { summarizeToolInput, summarizeToolOutput } from "../utils/toolSummary";

const SESSION_USAGE_TOKEN_BLOCK_SCHEMA = z.object({
  promptTokens: z.number(),
  completionTokens: z.number(),
  totalTokens: z.number(),
  promptCachedTokens: z.number(),
  promptCacheCreationTokens: z.number(),
});

const SESSION_USAGE_OUTPUT_SCHEMA = z
  .object({
    tokenSummary: z
      .object({
        totals: SESSION_USAGE_TOKEN_BLOCK_SCHEMA,
        byModel: z.record(z.string(), SESSION_USAGE_TOKEN_BLOCK_SCHEMA),
      })
      .nullable(),
    imageSummary: z
      .object({
        count: z.number(),
        inputTokens: z.number(),
        outputTokens: z.number(),
        totalTokens: z.number(),
        cost: z.number(),
      })
      .nullable(),
    timingSummary: z
      .object({
        totalMs: z.number(),
        cycles: z.array(
          z.object({
            label: z.string(),
            durationMs: z.number(),
            userMessageId: z.number(),
          }),
        ),
      })
      .nullable(),
  })
  .nullable();

/** Channel name for agent session events */
function agentChannel(sessionId: string): string {
  return `agent:session:${sessionId}`;
}

/** Channel name for agent session control events */
function agentControlChannel(sessionId: string): string {
  return `agent:session:${sessionId}:control`;
}

import { isLaunchUser, LAUNCH_USER_GAME_LIMIT } from "../lib/launchUser";

const SESSION_PUBLIC_ID_SCHEMA = z.string().min(1);

// ============================================================================
// Agent Chat - Session creation
// ============================================================================

const CREATE_SESSION_INPUT_SCHEMA = z
  .object({
    modelKey: z.string().default(DEFAULT_LOOM_AGENT_MODEL_KEY),
    effort: z.enum(LOOM_AGENT_EFFORT_LEVELS).default(DEFAULT_LOOM_AGENT_EFFORT),
    disableThinking: z.boolean().default(false),
    devMode: z.boolean().default(false),
    agentType: z.string().optional(),
  })
  .default({
    modelKey: DEFAULT_LOOM_AGENT_MODEL_KEY,
    effort: DEFAULT_LOOM_AGENT_EFFORT,
    disableThinking: false,
    devMode: false,
  });

// ============================================================================
// POC Endpoints - Match management
// ============================================================================

const START_MATCH_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  playerCount: z.number().min(1),
  /** Optional date override for playtesting daily games (YYYY-MM-DD format) */
  targetDate: z.string().optional(),
  /** Optional: start match against a specific version (for version preview) */
  gameVersionId: z.number().optional(),
});

const START_EXAMPLE_MATCH_INPUT_SCHEMA = z.object({
  slug: z.string(),
  playerCount: z.number().min(1),
  botSlots: z.array(z.number()).optional(),
});

const START_MATCH_OUTPUT_SCHEMA = z.object({
  matchId: z.number(),
  gameId: z.number(),
  gameVersionId: z.number().optional(),
  players: z.array(
    z.object({
      slot: z.number(),
      username: z.string(),
      playerType: z.enum(["human", "bot", "local"]),
    }),
  ),
  /** Asset URLs resolved from game manifest (assetId -> signedUrl) */
  assetMap: z.record(z.string(), z.string()),
});

function buildResumePlayers(playerCount: number, username: string | null | undefined) {
  return Array.from({ length: Math.max(1, playerCount) }, (_, i) => ({
    slot: i + 1,
    username: i === 0 ? username || generateRandomUsername() : `Bot ${i}`,
    playerType: (i === 0 ? "human" : "bot") as "human" | "bot" | "local",
  }));
}

/**
 * Throw a user-facing ORPCError for a service error.
 */
function throwServiceError(serviceError: ServiceError): never {
  throw new ORPCError("BAD_REQUEST", {
    message: formatServiceError(serviceError),
    data: { isUserFacing: true, serviceError },
  });
}

/** Send an agent turn event to Inngest. */
async function sendAgentTurn(params: {
  sessionId: number;
  userId: string;
  userMessage: string;
  userMessageId: number;
  modelKey: string;
  effort: string;
  disableThinking?: boolean;
  agentType?: string;
  gameId: number | null;
}) {
  await inngest.send({
    name: "loom.inference.turn",
    data: {
      sessionId: params.sessionId,
      userId: params.userId,
      userMessage: params.userMessage,
      userMessageId: params.userMessageId,
      modelKey: params.modelKey,
      effort: params.effort,
      disableThinking: params.disableThinking === true,
      agentType: params.agentType,
      gameId: params.gameId,
    },
  });

  logger.info("Triggered agent turn via Inngest", {
    sessionId: params.sessionId,
    userMessageId: params.userMessageId,
    gameId: params.gameId,
  });
}

function findPendingQuestions(
  messages: Array<{
    role: string;
    toolName: string | null;
    metadata: unknown;
    toolInput: unknown;
  }>,
): Question[] | null {
  let lastAskQuestionsIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "tool" && messages[i].toolName === "askQuestions") {
      lastAskQuestionsIdx = i;
      break;
    }
  }
  if (lastAskQuestionsIdx === -1) return null;

  const hasAnswerAfter = messages.slice(lastAskQuestionsIdx + 1).some((m) => {
    const meta = m.metadata as { questionsData?: unknown } | null;
    return m.role === "user" && meta?.questionsData;
  });
  if (hasAnswerAfter) return null;

  const toolInput = messages[lastAskQuestionsIdx].toolInput as {
    questions?: Question[];
  } | null;
  return toolInput?.questions ?? null;
}

export const loomRouter = baseRouter.router({
  // Start a match for a game by ID (simplified quickPlay)
  startMatch: protectedRouter
    .input(START_MATCH_INPUT_SCHEMA)
    .output(START_MATCH_OUTPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      const { gameId, playerCount, targetDate } = input;
      const user = context.user;

      // Launch users have a game limit
      if (isLaunchUser(user)) {
        const gamesPlayed = await context.cradle.matchRepository.countMatchesByCreator(user.id);
        if (gamesPlayed >= LAUNCH_USER_GAME_LIMIT) {
          throw new ORPCError("FORBIDDEN", {
            message: "Sign in to continue playing",
            data: { code: "LAUNCH_USER_GAME_LIMIT", gamesPlayed, limit: LAUNCH_USER_GAME_LIMIT },
          });
        }
      }

      // Find game
      const game = await context.cradle.gameRepository.findById(gameId);
      if (!game) {
        throw new Error(`Game not found: ${gameId}`);
      }

      if (game.manifest.playStyle === "daily") {
        const date = targetDate || getDailyGameTargetDate();
        const eligibility = await context.cradle.matchmakingService.canStartMatch(
          user.id,
          gameId,
          "daily",
          { targetDate: date },
        );
        if (!eligibility.allowed) {
          const completed =
            await context.cradle.matchRepository.findLatestCompletedMatchByCreatorWithParameters(
              user.id,
              gameId,
              { targetDate: date },
            );
          const existing =
            completed ??
            (await context.cradle.matchRepository.findLatestMatchByCreatorWithParameters(
              user.id,
              gameId,
              { targetDate: date },
            ));
          if (existing) {
            return {
              matchId: existing.matchId,
              gameId: game.id,
              gameVersionId: existing.gameVersionId,
              players: buildResumePlayers(existing.playerCount, user.username),
              assetMap: {},
            };
          }
          throw new ORPCError("BAD_REQUEST", {
            message: eligibility.reason || "Cannot start match",
          });
        }
      }

      return createMatchWithLobby(
        {
          gameVersionRepository: context.cradle.gameVersionRepository,
          lobbyRepository: context.cradle.lobbyRepository,
          lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
          matchRepository: context.cradle.matchRepository,
          assetRepository: context.cradle.assetRepository,
          simulator: context.cradle.simulator,
          s3Service: context.cradle.s3Service,
          redis: context.cradle.redis,
          botTrigger: context.cradle.botTrigger,
          matchEventBroadcaster: context.cradle.matchEventBroadcaster,
        },
        {
          game,
          versionSource: "published",
          userId: user.id,
          username: user.username,
          playerCount,
          targetDate,
        },
      );
    }),

  // Start a match for an example game by slug (no DB game required)
  startExampleMatch: protectedRouter
    .input(START_EXAMPLE_MATCH_INPUT_SCHEMA)
    .output(START_MATCH_OUTPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      const { slug, playerCount, botSlots } = input;
      const user = context.user;

      // Ensure a game record exists for this example game (create if needed)
      let game = await context.cradle.gameRepository.findBySlug(slug);

      if (!game) {
        // Discover example game info
        const exampleGames = await discoverExampleGames();
        const exampleGame = exampleGames.find((g) => g.slug === slug);

        if (!exampleGame) {
          throw new Error(`Example game not found: ${slug}`);
        }

        // Create minimal game record for this example
        const newGame = await context.cradle.gameRepository.create({
          slug,
          title: exampleGame.name,
          subtitle: exampleGame.description?.overview ?? "",
          rulebook: "",
          manifest: {
            minPlayers: exampleGame.minPlayers,
            maxPlayers: exampleGame.maxPlayers,
          },
          ownerUserId: SYSTEM_OWNER_ID,
        });

        // Create a game version for this example (files loaded from filesystem at runtime)
        await context.cradle.gameVersionRepository.createNextVersion(
          newGame.id,
          {
            files: null,
            engine: "loom",
          },
          true, // isActive
        );

        // Update manifest with full metadata
        await context.cradle.gameRepository.updateGameMetadata(newGame.id, {
          manifest: {
            minPlayers: exampleGame.minPlayers,
            maxPlayers: exampleGame.maxPlayers,
            description: exampleGame.description ?? null,
            leaderboardMode: exampleGame.leaderboardMode ?? undefined,
            playStyle: exampleGame.playStyle ?? undefined,
          },
        });

        game = await context.cradle.gameRepository.findBySlug(slug);
        logger.info("Created game record for example game", { slug, gameId: newGame.id });
      }

      if (!game) {
        throw new Error(`Failed to find or create game for slug: ${slug}`);
      }

      if (game.manifest.playStyle === "daily") {
        const date = getDailyGameTargetDate();
        const eligibility = await context.cradle.matchmakingService.canStartMatch(
          user.id,
          game.id,
          "daily",
          { targetDate: date },
        );
        if (!eligibility.allowed) {
          const completed =
            await context.cradle.matchRepository.findLatestCompletedMatchByCreatorWithParameters(
              user.id,
              game.id,
              { targetDate: date },
            );
          const existing =
            completed ??
            (await context.cradle.matchRepository.findLatestMatchByCreatorWithParameters(
              user.id,
              game.id,
              { targetDate: date },
            ));
          if (existing) {
            return {
              matchId: existing.matchId,
              gameId: game.id,
              gameVersionId: existing.gameVersionId,
              players: buildResumePlayers(existing.playerCount, user.username),
              assetMap: {},
            };
          }
          throw new ORPCError("BAD_REQUEST", {
            message: eligibility.reason || "Cannot start match",
          });
        }
      }

      // Get latest loom-engine game version (may need to create one if game existed with different engine)
      const existingVersion = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
        game.id,
      );

      let gameVersionId: number;

      // If no version exists or it's not a loom engine, create a loom version
      if (!existingVersion || existingVersion.engine !== "loom") {
        const exampleGames = await discoverExampleGames();
        const exampleGame = exampleGames.find((g) => g.slug === slug);

        if (!exampleGame) {
          throw new Error(`Example game not found: ${slug}`);
        }

        const versionResult = await context.cradle.gameVersionRepository.createNextVersion(
          game.id,
          {
            files: null,
            engine: "loom",
          },
          true, // isActive
        );

        if (!versionResult) {
          throw new Error("Failed to create loom game version");
        }

        gameVersionId = versionResult.id;
        logger.info("Created loom version for existing game", {
          slug,
          gameId: game.id,
          versionId: versionResult.id,
        });
      } else {
        gameVersionId = existingVersion.id;
      }

      // Create lobby
      const lobby = await context.cradle.lobbyRepository.create({
        gameId: game.id,
        creatorUserId: user.id,
        name: `Example - ${game.title}`,
        minPlayers: playerCount,
        maxPlayers: playerCount,
      });

      // Determine which slots should be bots
      // If botSlots provided, use it; otherwise default to all non-player-1 slots
      const effectiveBotSlots =
        botSlots ?? Array.from({ length: playerCount - 1 }, (_, i) => i + 2);
      const botSlotSet = new Set(effectiveBotSlots);

      // Add players to lobby
      // Slot 1 is the logged-in user. Other slots are bots or humans (no userId) based on toggle.
      for (let slot = 1; slot <= playerCount; slot++) {
        if (slot === 1 && !botSlotSet.has(slot)) {
          await context.cradle.lobbyPlayerRepository.addPlayer({
            lobbyId: lobby.id,
            userId: user.id,
            playerSlot: slot,
            playerType: "human",
          });
        } else if (botSlotSet.has(slot)) {
          await context.cradle.lobbyPlayerRepository.addPlayer({
            lobbyId: lobby.id,
            userId: null,
            playerSlot: slot,
            playerType: "bot",
            botUsername: generateBotUsername(),
          });
        } else {
          await context.cradle.lobbyPlayerRepository.addPlayer({
            lobbyId: lobby.id,
            userId: null,
            playerSlot: slot,
            playerType: "local",
            botUsername: generateBotUsername(),
          });
        }
      }

      // Create match
      const match = await context.cradle.matchRepository.create({
        gameVersionId,
        playerCount,
      });

      // For daily games, set targetDate in game_parameters (use Eastern time)
      if (game.manifest.playStyle === "daily") {
        const today = getDailyGameTargetDate();
        await context.cradle.matchRepository.updateGameParameters(match.id, { targetDate: today });
      }

      // Update lobby with match reference
      await context.cradle.lobbyRepository.setMatchId(lobby.id, match.id);

      // Start the game
      const startResult = await context.cradle.simulator.startGame({
        matchId: match.id,
        playerCount,
      });

      if (!startResult.success) {
        if (startResult.serviceError) throwServiceError(startResult.serviceError);
        throw new Error(startResult.message || "Failed to start game");
      }

      // Update match to active status
      await context.cradle.matchRepository.updateStatus(match.id, "active", startResult.gameState);
      await context.cradle.lobbyRepository.updateStatus(lobby.id, "ready");

      // Trigger bot turn if current player is a bot
      await triggerBotTurnIfNeeded({
        lobbyId: lobby.id,
        lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
        matchId: match.id,
        botTrigger: context.cradle.botTrigger,
      });

      // Get players
      const lobbyPlayers = await context.cradle.lobbyPlayerRepository.getPlayersByLobby(lobby.id);
      const players = lobbyPlayers.map((p) => ({
        slot: p.playerSlot,
        username: p.userId
          ? user.username || generateRandomUsername()
          : p.botUsername || generateBotUsername(),
        playerType: p.playerType as "human" | "bot" | "local",
      }));

      // Resolve assets - for example games, check manifest from filesystem
      const exampleGamesForAssets = await discoverExampleGames();
      const exampleGameForAssets = exampleGamesForAssets.find((g) => g.slug === slug);
      const assetSets = exampleGameForAssets?.assetSets ?? ["standard-playing-cards"];

      const [prefabAssets, localAssets] = await Promise.all([
        resolveLoomAssets(
          { s3Service: context.cradle.s3Service, redis: context.cradle.redis },
          assetSets,
          [],
        ),
        getExampleGameAssets(slug),
      ]);

      const assetMap = { ...prefabAssets, ...localAssets };

      logger.info("Example match started", {
        slug,
        matchId: match.id,
        gameId: game.id,
        playerCount,
        assetCount: Object.keys(assetMap).length,
      });

      return { matchId: match.id, gameId: game.id, gameVersionId, players, assetMap };
    }),

  /**
   * Start a preview match - used by the Studio preview panel.
   */
  startPreviewMatch: protectedRouter
    .input(START_MATCH_INPUT_SCHEMA)
    .output(START_MATCH_OUTPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      const { gameId, playerCount, targetDate, gameVersionId } = input;
      const user = context.user;

      const game = await context.cradle.gameRepository.findById(gameId);
      if (!game) {
        throw new Error(`Game not found: ${gameId}`);
      }

      const targetVersion = gameVersionId
        ? await (async () => {
            const version = await context.cradle.gameVersionRepository.findById(gameVersionId);
            if (!version || version.gameId !== gameId) {
              throw new Error(`Version ${gameVersionId} not found for game ${gameId}`);
            }
            return version;
          })()
        : await getPlayableLoomVersion(
            { gameVersionRepository: context.cradle.gameVersionRepository },
            { id: game.id, slug: game.slug },
          );

      if (!targetVersion) {
        throw new Error("Game has no playable version yet");
      }

      return createMatchWithLobby(
        {
          gameVersionRepository: context.cradle.gameVersionRepository,
          lobbyRepository: context.cradle.lobbyRepository,
          lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
          matchRepository: context.cradle.matchRepository,
          assetRepository: context.cradle.assetRepository,
          simulator: context.cradle.simulator,
          s3Service: context.cradle.s3Service,
          redis: context.cradle.redis,
          botTrigger: context.cradle.botTrigger,
          matchEventBroadcaster: context.cradle.matchEventBroadcaster,
        },
        {
          game,
          versionSource: {
            versionId: targetVersion.id,
            files: targetVersion.files as Record<string, string> | null,
          },
          userId: user.id,
          username: user.username,
          playerCount,
          lobbyNamePrefix: "Preview",
          targetDate,
          isStudio: true,
        },
      );
    }),

  /**
   * Get resolved assets for a game (for resuming existing matches).
   */
  getGameAssets: protectedRouter
    .input(z.object({ gameId: z.number() }))
    .output(
      z.object({
        assetMap: z.record(z.string(), z.string()),
        gameVersionId: z.number().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { gameId } = input;

      const game = await context.cradle.gameRepository.findById(gameId);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }

      const gameVersion =
        await context.cradle.gameVersionRepository.findLatestActiveByGameId(gameId);
      if (!gameVersion) {
        return { assetMap: {}, gameVersionId: undefined };
      }

      // Extract asset sets from game manifest
      let assetSets: string[] = [];
      const gameVersionFiles = gameVersion.files as Record<string, string> | null;
      if (gameVersionFiles && Object.keys(gameVersionFiles).length > 0) {
        try {
          const { LoomCompiler } = await import("@fifth-door/loom/compiler");
          const compiler = new LoomCompiler();
          const compileResult = await compiler.compile({ files: gameVersionFiles });
          assetSets = compileResult.game.manifest.assets?.sets ?? [];
        } catch (error) {
          logger.warn("Failed to extract manifest from game files", { gameId, error });
        }
      }

      // Get custom assets from database
      const customAssets = await context.cradle.assetRepository.getAssetsForGameVersion(
        gameVersion.id,
      );
      const customAssetsMap = customAssets.map((a) => ({ slug: a.slug, url: a.url }));

      // Resolve assets
      const assetMap = await resolveLoomAssets(
        { s3Service: context.cradle.s3Service, redis: context.cradle.redis },
        assetSets,
        customAssetsMap,
      );

      return { assetMap, gameVersionId: gameVersion.id };
    }),

  listGames: protectedRouter
    .input(
      z
        .object({
          limit: z.number().min(1).max(50).optional(),
        })
        .optional(),
    )
    .output(
      z.array(
        z.object({
          id: z.number(),
          slug: z.string(),
          title: z.string(),
          subtitle: z.string().nullable(),
          minPlayers: z.number(),
          maxPlayers: z.number(),
          createdAt: z.date(),
          generationDurationSeconds: z.number().nullable(),
          modelKey: z.string().nullable(),
          creatorName: z.string().nullable(),
          leaderboardMode: z.string().nullable(),
          isDaily: z.boolean(),
        }),
      ),
    )
    .handler(async ({ input, context }) => {
      const limit = input?.limit || 25;

      const games = await context.cradle.database
        .selectFrom("games")
        .innerJoin("gameVersions", "games.id", "gameVersions.gameId")
        .leftJoin("user", "games.ownerUserId", "user.id")
        .leftJoin("jobs", (join) =>
          join
            .onRef("jobs.gameId", "=", "games.id")
            .on("jobs.type", "=", "loom-generation")
            .on("jobs.status", "=", "completed"),
        )
        .where("gameVersions.engine", "=", "loom")
        .where("gameVersions.isActive", "=", true)
        .where((eb) =>
          eb.or([eb("gameVersions.seeded", "=", false), eb("gameVersions.seeded", "is", null)]),
        )
        .select([
          "games.id",
          "games.slug",
          "games.title",
          "games.subtitle",
          "games.manifest",
          "games.createdAt",
          "user.username as creatorName",
          "jobs.createdAt as jobCreatedAt",
          "jobs.completedAt as jobCompletedAt",
          "jobs.result as jobResult",
        ])
        .distinct()
        .orderBy("games.createdAt", "desc")
        .limit(limit)
        .execute();

      return games.map((game) => {
        const result = game as typeof game & {
          creatorName: string | null;
          jobCreatedAt: Date | null;
          jobCompletedAt: Date | null;
          jobResult: { modelKey?: string } | null;
        };
        let generationDurationSeconds: number | null = null;
        if (result.jobCreatedAt && result.jobCompletedAt) {
          generationDurationSeconds = Math.round(
            (result.jobCompletedAt.getTime() - result.jobCreatedAt.getTime()) / 1000,
          );
        }
        return {
          id: result.id,
          slug: result.slug,
          title: result.title !== UNTITLED_GAME_TITLE ? result.title : "Untitled Game",
          subtitle: result.subtitle,
          minPlayers: result.manifest.minPlayers,
          maxPlayers: result.manifest.maxPlayers,
          createdAt: result.createdAt,
          generationDurationSeconds,
          modelKey: result.jobResult?.modelKey ?? null,
          creatorName: result.creatorName,
          leaderboardMode: result.manifest.leaderboardMode ?? null,
          isDaily: result.manifest.playStyle === "daily",
        };
      });
    }),

  // Public endpoint - no auth required (used for play page start screen)
  getGame: baseRouter
    .input(z.object({ gameId: z.number() }))
    .output(
      z
        .object({
          id: z.number(),
          slug: z.string(),
          title: z.string(),
          subtitle: z.string().nullable(),
          minPlayers: z.number(),
          maxPlayers: z.number(),
          leaderboardMode: z.string().nullable(),
          isDaily: z.boolean(),
          gameDescription: GAME_DESCRIPTION_SCHEMA.nullable(),
          startScreenConfig: START_SCREEN_CONFIG_SCHEMA.nullable(),
        })
        .nullable(),
    )
    .handler(async ({ input, context }) => {
      const game = await context.cradle.gameRepository.findById(input.gameId);
      if (!game) return null;

      let gameDescription: GameDescription | null = null;
      if (game.manifest.description) {
        const parsed = game.manifest.description;
        if (
          parsed &&
          typeof parsed.overview === "string" &&
          typeof parsed.goal === "string" &&
          Array.isArray(parsed.gameplay) &&
          typeof parsed.end === "string"
        ) {
          gameDescription = {
            overview: parsed.overview,
            goal: parsed.goal,
            gameplay: parsed.gameplay,
            end: parsed.end,
          };
        }
      }

      const startScreenConfig = game.startScreenConfig
        ? START_SCREEN_CONFIG_SCHEMA.safeParse(game.startScreenConfig)
        : null;

      return {
        id: game.id,
        slug: game.slug,
        title: game.title !== UNTITLED_GAME_TITLE ? game.title : "Untitled Game",
        subtitle: game.subtitle,
        minPlayers: game.manifest.minPlayers,
        maxPlayers: game.manifest.maxPlayers,
        leaderboardMode: game.manifest.leaderboardMode ?? null,
        isDaily: game.manifest.playStyle === "daily",
        gameDescription,
        startScreenConfig: startScreenConfig?.success ? startScreenConfig.data : null,
      };
    }),

  quickPlay: protectedRouter
    .input(z.object({ gameSlug: z.string() }))
    .output(
      z.object({
        matchId: z.number(),
        lobbyId: z.number(),
        players: z.array(
          z.object({
            playerId: z.string(),
            slot: z.number(),
            username: z.string(),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      const { gameSlug } = input;
      const user = context.user;

      const game = await context.cradle.gameRepository.findBySlug(gameSlug);
      if (!game) {
        throw new Error(`Game not found: ${gameSlug}`);
      }

      if (!game.publishedGameVersionId) {
        throw new Error(`Game ${gameSlug} has not been published`);
      }
      const gameVersion = await context.cradle.gameVersionRepository.findPublishedVersion(
        game.publishedGameVersionId,
      );
      if (!gameVersion) {
        throw new Error("Published game version not found");
      }
      if (gameVersion.engine !== "loom") {
        throw new Error(`Game ${gameSlug} is not a Loom game`);
      }

      const playerCount = getDefaultPlayerCount(game.manifest);

      const lobby = await context.cradle.lobbyRepository.create({
        gameId: game.id,
        creatorUserId: user.id,
        name: `Loom Test - ${game.title}`,
        minPlayers: game.manifest.minPlayers,
        maxPlayers: game.manifest.maxPlayers,
      });

      await context.cradle.lobbyPlayerRepository.addPlayer({
        lobbyId: lobby.id,
        userId: user.id,
        playerSlot: 1,
        playerType: "human",
      });

      const botsNeeded = playerCount - 1;
      for (let i = 0; i < botsNeeded; i++) {
        const botUsername = generateBotUsername();
        await context.cradle.lobbyPlayerRepository.addPlayer({
          lobbyId: lobby.id,
          userId: null,
          playerSlot: i + 2,
          playerType: "bot",
          botUsername,
        });
      }

      const match = await context.cradle.matchRepository.create({
        gameVersionId: gameVersion.id,
        playerCount,
      });

      await context.cradle.lobbyRepository.setMatchId(lobby.id, match.id);

      const startResult = await context.cradle.simulator.startGame({
        matchId: match.id,
        playerCount,
      });

      if (!startResult.success) {
        if (startResult.serviceError) throwServiceError(startResult.serviceError);
        throw new Error(startResult.message || "Failed to start game");
      }

      await context.cradle.matchRepository.updateStatus(match.id, "active", startResult.gameState);
      await context.cradle.lobbyRepository.updateStatus(lobby.id, "ready");

      const lobbyPlayers = await context.cradle.lobbyPlayerRepository.getPlayersByLobby(lobby.id);
      const players = lobbyPlayers.map((p) => ({
        playerId: p.id.toString(),
        slot: p.playerSlot,
        username: p.userId
          ? user.username || generateRandomUsername()
          : p.botUsername || generateBotUsername(),
      }));

      return { matchId: match.id, lobbyId: lobby.id, players };
    }),

  // Get daily game stats for a user (streaks, total played)
  getDailyStats: protectedRouter
    .input(
      z.object({
        gameId: z.number(),
      }),
    )
    .output(
      z.object({
        totalPlayed: z.number(),
        currentStreak: z.number(),
        longestStreak: z.number(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { gameId } = input;
      const userId = context.user.id;

      const stats = await context.cradle.matchResultsRepository.getUserDailyStats(userId, gameId);

      return stats;
    }),

  // List example loom games from filesystem (packages/loom/src/games/)
  listExampleGames: protectedRouter
    .input(z.void())
    .output(
      z.array(
        z.object({
          slug: z.string(),
          name: z.string(),
          minPlayers: z.number(),
          maxPlayers: z.number(),
          description: GAME_DESCRIPTION_SCHEMA.nullable(),
          isReferenceGame: z.boolean(),
          leaderboardMode: z
            .enum(["competitive", "high_score", "low_score", "win_loss", "none"])
            .nullable(),
          playStyle: z.enum(["standard", "daily"]).nullable(),
          showVictoryScreen: z.boolean().optional(),
        }),
      ),
    )
    .handler(async () => {
      const games = await discoverExampleGames();

      return games.map((game) => ({
        slug: game.slug,
        name: game.name,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        description: game.description,
        isReferenceGame: game.isReferenceGame,
        leaderboardMode: game.leaderboardMode,
        playStyle: game.playStyle,
        showVictoryScreen: game.showVictoryScreen,
      }));
    }),

  // ============================================================================
  // Agent Chat - Conversational game design and generation
  // ============================================================================

  /** Create a new agent chat session */
  createSession: protectedRouter
    .input(CREATE_SESSION_INPUT_SCHEMA)
    .output(
      z.object({
        sessionId: z.string(),
        modelKey: z.string(),
        effort: z.string(),
        disableThinking: z.boolean(),
        gameId: z.number().nullable(),
      }),
    )
    .handler(async ({ input, context }) => {
      const userId = context.user.id;
      const isAdminUser = context.user.admin === true;
      const { modelKey, effort } = input;
      const disableThinking = isAdminUser && input.disableThinking;
      const devMode = isAdminUser && input.devMode;
      const agentType = isAdminUser ? input.agentType : undefined;

      logger.info("Creating new agent chat session", { userId, modelKey, agentType });

      const conversation = await context.cradle.conversationRepository.create({
        type: "builder",
        content: "",
        status: "active",
        metadata: {
          engine: "loom",
          mode: "agent-chat",
          modelKey,
          effort,
          disableThinking,
          devMode,
          agentType,
          userId,
        },
      });

      logger.info("Agent chat session created", { sessionId: conversation.id });

      return {
        sessionId: conversation.publicId,
        modelKey,
        effort,
        disableThinking,
        gameId: null,
      };
    }),

  /** List user's agent chat sessions */
  listSessions: protectedRouter
    .input(
      z
        .object({
          limit: z.number().min(1).max(50).optional(),
          offset: z.number().min(0).optional(),
          search: z.string().optional(),
        })
        .optional(),
    )
    .output(
      z.object({
        sessions: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            hasGame: z.boolean(),
            gameId: z.number().nullable(),
            gameSlug: z.string().nullable(),
            coverImageUrl: z.string().nullable(),
            devMode: z.boolean(),
            updatedAt: z.date(),
            createdAt: z.date(),
          }),
        ),
        hasMore: z.boolean(),
      }),
    )
    .handler(async ({ input, context }) => {
      const limit = input?.limit || 20;
      const offset = input?.offset || 0;
      const search = input?.search?.trim() || null;
      const userId = context.user.id;

      // Get conversations of type 'builder' owned by this user
      let query = context.cradle.database
        .selectFrom("conversations")
        .leftJoin("games", "conversations.gameId", "games.id")
        .leftJoin("messages", "conversations.id", "messages.conversationId")
        .select([
          "conversations.id",
          "conversations.publicId",
          "conversations.gameId",
          "conversations.updatedAt",
          "conversations.createdAt",
          "conversations.metadata",
          "games.title as gameTitle",
          "games.slug as gameSlug",
          "games.coverImageUrl as gameCoverImageUrl",
        ])
        .where("conversations.type", "=", "builder")
        .where("conversations.status", "=", "active")
        .where(sql<boolean>`conversations.metadata->>'userId' = ${userId}`)
        .distinctOn("conversations.id")
        .orderBy("conversations.id", "desc")
        .orderBy("conversations.updatedAt", "desc");

      if (search) {
        // Escape SQL LIKE wildcards to prevent unintended pattern matching
        const escapedSearch = search.replace(/[%_]/g, "\\$&");
        query = query.where((eb) =>
          eb.or([
            eb("games.title", "ilike", `%${escapedSearch}%`),
            eb.exists(
              eb
                .selectFrom("messages as m")
                .select(sql<number>`1`.as("one"))
                .where("m.conversationId", "=", eb.ref("conversations.id"))
                .where("m.role", "=", "user")
                .where("m.content", "ilike", `%${escapedSearch}%`)
                .limit(1),
            ),
          ]),
        );
      }

      // Fetch one extra row to determine if there are more results
      const conversations = await query
        .limit(limit + 1)
        .offset(offset)
        .execute();

      const hasMore = conversations.length > limit;
      const pageConversations = conversations.slice(0, limit);

      const isAdmin = context.user.admin === true;

      // Get first user message for each conversation to use as title
      const sessionsWithTitles = await Promise.all(
        pageConversations.map(async (conv) => {
          const firstMessage = await context.cradle.database
            .selectFrom("messages")
            .select(["content"])
            .where("conversationId", "=", conv.id)
            .where("role", "=", "user")
            .orderBy("createdAt", "asc")
            .limit(1)
            .executeTakeFirst();

          const title =
            (conv.gameTitle && conv.gameTitle !== UNTITLED_GAME_TITLE ? conv.gameTitle : null) ||
            (firstMessage?.content
              ? firstMessage.content.slice(0, 50) + (firstMessage.content.length > 50 ? "..." : "")
              : "New Chat");

          const metadata = conv.metadata as { devMode?: boolean } | null;

          return {
            id: conv.publicId,
            title,
            hasGame: conv.gameId !== null,
            gameId: conv.gameId,
            gameSlug: conv.gameSlug || null,
            coverImageUrl: conv.gameCoverImageUrl
              ? await context.cradle.s3Service.signUrlIfS3(conv.gameCoverImageUrl)
              : null,
            devMode: isAdmin && (metadata?.devMode || false),
            updatedAt: conv.updatedAt,
            createdAt: conv.createdAt,
          };
        }),
      );

      return { sessions: sessionsWithTitles, hasMore };
    }),

  /** Get session details with messages */
  getSession: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        viewMode: z.enum(["user", "dev"]).optional(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        id: z.string(),
        gameId: z.number().nullable(),
        hasActiveVersion: z.boolean(),
        gameSlug: z.string().nullable(),
        gameTitle: z.string().nullable(),
        minPlayers: z.number().nullable(),
        maxPlayers: z.number().nullable(),
        leaderboardMode: z
          .enum(["competitive", "high_score", "low_score", "win_loss", "none"])
          .nullable(),
        playStyle: z.enum(["standard", "daily"]).nullable(),
        gameDescription: GAME_DESCRIPTION_SCHEMA.nullable(),
        gameStatus: GAME_STATUS_SCHEMA,
        hasCompletedBuild: z.boolean(),
        status: z.string(),
        modelKey: z.string(),
        effort: z.string(),
        disableThinking: z.boolean(),
        devMode: z.boolean(),
        isProcessing: z.boolean(),
        lastError: z
          .object({
            message: z.string(),
            lastUserMessageId: z.number(),
            recoverable: z.boolean(),
            timestamp: z.string(),
          })
          .nullable(),
        messages: z.array(
          z.object({
            id: z.number(),
            role: z.enum(["user", "assistant", "system", "attachment", "tool"]),
            content: z.string(),
            toolName: z.string().nullable(),
            userMessage: z.string().nullable(),
            createdAt: z.date(),
            usage: z
              .object({
                promptTokens: z.number(),
                completionTokens: z.number(),
                totalTokens: z.number(),
                promptCachedTokens: z.number().optional(),
                promptCacheCreationTokens: z.number().optional(),
                modelKey: z.string().optional(),
              })
              .nullable(),
            toolUsage: z
              .array(
                z.object({
                  promptTokens: z.number(),
                  completionTokens: z.number(),
                  totalTokens: z.number(),
                  promptCachedTokens: z.number().optional(),
                  promptCacheCreationTokens: z.number().optional(),
                  modelKey: z.string().optional(),
                }),
              )
              .nullable(),
            model: z
              .object({
                selected: z.string(),
                used: z.string(),
              })
              .nullable(),
            imageUrl: z.string().nullable(),
            toolArgSummary: z.string().nullable().optional(),
            toolOutputSummary: z.array(z.string()).nullable().optional(),
            toolSuccess: z.boolean().optional(),
            toolDurationMs: z.number().optional(),
            attachedElementLabel: z.string().nullable().optional(),
            questionsData: QUESTIONS_DATA_SCHEMA.nullable().optional(),
            isInternal: z.boolean().optional(),
            buildProgress: z
              .object({
                isEdit: z.boolean(),
                isRemix: z.boolean().optional(),
                completed: z.boolean(),
                stage: BUILD_STAGE_SCHEMA.optional(),
              })
              .nullish(),
            images: z.array(LOOM_MESSAGE_IMAGE_SCHEMA).nullable().optional(),
            imageUsage: z
              .object({
                count: z.number(),
                inputTokens: z.number(),
                outputTokens: z.number(),
                totalTokens: z.number(),
                cost: z.number().optional(),
              })
              .nullable()
              .optional(),
          }),
        ),
        pendingQuestions: z.array(QUESTION_SCHEMA).nullable(),
        sessionUsage: SESSION_USAGE_OUTPUT_SCHEMA,
      }),
    )
    .handler(async ({ input, context }) => {
      const conversation = context.conversation;
      const sessionId = conversation.id;
      const { viewMode } = input;
      const metadata = conversation.metadata as { devMode?: boolean } | undefined;
      const isAdmin = context.user.admin === true;

      const effectiveViewMode = isAdmin
        ? (viewMode ?? (metadata?.devMode ? "dev" : "user"))
        : "user";
      const isUserView = effectiveViewMode !== "dev";
      const messages = await context.cradle.loomMessageRepository.findBySessionId(sessionId, {
        excludeInternal: isUserView,
        excludeTools: isUserView,
      });

      let gameSlug: string | null = null;
      let gameTitle: string | null = null;
      let hasActiveVersion = false;
      let minPlayers: number | null = null;
      let maxPlayers: number | null = null;
      let leaderboardMode: LeaderboardMode | null = null;
      let playStyle: PlayStyle | null = null;
      let gameDescription: GameDescription | null = null;
      let gameStatus: GameStatus = "unbuilt";
      let hasCompletedBuild = false;
      if (conversation.gameId) {
        const game = await context.cradle.gameRepository.findById(conversation.gameId);
        gameSlug = game?.slug || null;
        gameTitle = game?.title && game.title !== UNTITLED_GAME_TITLE ? game.title : null;
        gameStatus = (game?.status as GameStatus) || "unbuilt";
        hasCompletedBuild = await context.cradle.gameRepository.hasCompletedBuild(
          conversation.gameId,
        );
        if (game) {
          const activeVersion = await context.cradle.gameRepository.findLatestActiveWithFiles(
            game.id,
          );
          hasActiveVersion = activeVersion != null;
          // Example games have files in filesystem, not DB
          if (!hasActiveVersion && game.slug) {
            hasActiveVersion = await isExampleGame(game.slug);
          }
          minPlayers = game.manifest.minPlayers || null;
          maxPlayers = game.manifest.maxPlayers || null;
          leaderboardMode = (game.manifest.leaderboardMode as LeaderboardMode) || null;
          playStyle = (game.manifest.playStyle as PlayStyle) || null;
          if (game.manifest.description) {
            const parsed = game.manifest.description;
            if (
              parsed &&
              typeof parsed.overview === "string" &&
              typeof parsed.goal === "string" &&
              Array.isArray(parsed.gameplay) &&
              typeof parsed.end === "string"
            ) {
              gameDescription = {
                overview: parsed.overview,
                goal: parsed.goal,
                gameplay: parsed.gameplay,
                end: parsed.end,
              };
            }
          }
        }
      }

      // Extract session status from metadata (handles staleness detection)
      const sessionStatus = context.cradle.conversationRepository.getSessionStatus(
        conversation,
        messages,
      );
      const {
        modelKey,
        effort,
        disableThinking,
        devMode: rawDevMode,
        lastError,
        isProcessing,
      } = sessionStatus;
      const devMode = isAdmin && rawDevMode;

      const sessionUsage =
        context.user.admin === true
          ? aggregateLoomSessionUsage(
              await context.cradle.loomMessageRepository.findBySessionId(sessionId),
            )
          : null;

      return {
        id: conversation.publicId,
        gameId: conversation.gameId,
        hasActiveVersion,
        gameSlug,
        gameTitle,
        minPlayers,
        maxPlayers,
        leaderboardMode,
        playStyle,
        gameDescription,
        gameStatus,
        hasCompletedBuild,
        status: conversation.status,
        modelKey,
        effort,
        disableThinking,
        devMode,
        isProcessing,
        lastError,
        messages: await Promise.all(
          messages
            // Filter messages based on mode:
            // - Dev mode: show internal (raw) messages, hide summarized versions
            // - User mode: show summarized messages, hide internal (raw) versions
            .filter((m) => {
              const meta = m.metadata as { internal?: boolean; summarized?: boolean } | null;
              if (devMode) {
                return !meta?.summarized;
              }
              return !meta?.internal;
            })
            .map(async (m) => {
              const msgMeta = m.metadata as {
                usage?: {
                  promptTokens: number;
                  completionTokens: number;
                  totalTokens: number;
                  promptCachedTokens?: number;
                  promptCacheCreationTokens?: number;
                  modelKey?: string;
                };
                toolUsage?: Array<{
                  promptTokens: number;
                  completionTokens: number;
                  totalTokens: number;
                  promptCachedTokens?: number;
                  promptCacheCreationTokens?: number;
                  modelKey?: string;
                }>;
                model?: { selected: string; used: string };
                imageUrl?: string;
                attachedElementLabel?: string;
                questionsData?: z.infer<typeof QUESTIONS_DATA_SCHEMA>;
                images?: z.infer<typeof LOOM_MESSAGE_IMAGE_SCHEMA>[];
                imageUsage?: {
                  count: number;
                  inputTokens: number;
                  outputTokens: number;
                  totalTokens: number;
                  cost?: number;
                };
                internal?: boolean;
                summarized?: boolean;
                toolCompletedAt?: string;
                toolStreamingStartedAt?: string;
              } | null;

              const signedImageUrl = msgMeta?.imageUrl
                ? await context.cradle.s3Service.signUrlIfS3(msgMeta.imageUrl)
                : null;

              const signedImages = msgMeta?.images
                ? await Promise.all(
                    msgMeta.images.map(async (img) => ({
                      url: (await context.cradle.s3Service.signUrlIfS3(img.url)) || img.url,
                      mimeType: img.mimeType,
                    })),
                  )
                : null;

              const toolInput = m.toolInput as Record<string, unknown> | null;
              const toolOutput = m.toolOutput as Record<string, unknown> | null;

              // Messages with internal: true in metadata are hidden in user mode
              const isInternal = msgMeta?.internal ?? false;

              return {
                id: m.id,
                role: m.role,
                content: m.content,
                toolName: m.toolName,
                userMessage: m.userMessage,
                createdAt: m.createdAt,
                usage: msgMeta?.usage ?? null,
                toolUsage: msgMeta?.toolUsage ?? null,
                model: msgMeta?.model ?? null,
                imageUrl: signedImageUrl,
                attachedElementLabel: msgMeta?.attachedElementLabel ?? null,
                questionsData: msgMeta?.questionsData ?? null,
                buildProgress: (msgMeta as Record<string, unknown> | undefined)?.buildProgress as
                  | { isEdit: boolean; completed: boolean; stage?: BuildStage }
                  | undefined,
                images: signedImages,
                imageUsage: msgMeta?.imageUsage ?? null,
                ...(devMode
                  ? {
                      isInternal,
                      ...(m.role === "tool"
                        ? {
                            toolArgSummary: summarizeToolInput(m.toolName, toolInput),
                            toolOutputSummary: summarizeToolOutput(m.toolName, toolOutput),
                            toolSuccess: toolOutput
                              ? (toolOutput.success as boolean) !== false
                              : undefined,
                            toolDurationMs: msgMeta?.toolCompletedAt
                              ? new Date(msgMeta.toolCompletedAt as string).getTime() -
                                (msgMeta.toolStreamingStartedAt
                                  ? new Date(msgMeta.toolStreamingStartedAt as string).getTime()
                                  : m.createdAt.getTime())
                              : undefined,
                          }
                        : {}),
                    }
                  : {}),
              };
            }),
        ),
        pendingQuestions: findPendingQuestions(messages),
        sessionUsage,
      };
    }),

  /** Soft delete an agent chat session */
  deleteSession: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ context }) => {
      const sessionId = context.conversation.id;

      // Soft delete by setting status to 'deleted'
      await context.cradle.database
        .updateTable("conversations")
        .set({ status: "deleted", updatedAt: new Date() })
        .where("id", "=", sessionId)
        .execute();

      logger.info("Agent chat session deleted", { sessionId });

      return { success: true };
    }),

  // ============================================================================
  // Agent Turn - Inngest-backed agent execution with pub/sub streaming
  // ============================================================================

  /**
   * Trigger an agent turn via Inngest.
   * Returns immediately after queueing the job.
   * Events are received via the unified SSE endpoint (events.subscribe with agent-session channel).
   */
  triggerAgentTurn: protectedRouter
    .input(
      SEND_LOOM_MESSAGE_INPUT_SCHEMA.extend({
        content: z.string().min(1),
        modelKey: z.enum(LOOM_AGENT_MODEL_KEYS).optional(),
        effort: z.enum(LOOM_AGENT_EFFORT_LEVELS).optional(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        success: z.boolean(),
        userMessageId: z.number(),
        gameId: z.number().nullable(),
        gameSlug: z.string().nullable(),
      }),
    )
    .handler(async ({ input, context }) => {
      const {
        content,
        modelKey,
        effort,
        disableThinking,
        role = "user",
        attachment,
        metadata,
        images,
      } = input;
      const userId = context.user.id;

      const conversation = context.conversation;
      const sessionId = conversation.id;
      const sessionPublicId = conversation.publicId;

      // Check rate limits before processing (skip for admins)
      if (!context.user.admin) {
        await context.cradle.rateLimitService.checkRateLimits({
          sessionId,
          userId,
          sessionTokenLimit: context.user.sessionTokenLimit,
          userTokenLimit: context.user.userTokenLimit,
        });
      }

      // Store attachment context as a separate message before the user message
      if (attachment) {
        await context.cradle.loomMessageRepository.create({
          sessionId,
          role: "attachment",
          content: attachment.context,
        });
      }

      // Store user message
      const userMessage = await context.cradle.loomMessageRepository.create({
        sessionId,
        role,
        content,
        metadata: {
          ...(attachment ? { attachedElementLabel: attachment.label } : {}),
          ...(metadata || {}),
          ...(images && images.length > 0 ? { images } : {}),
        },
      });

      // Mark agent as processing
      await context.cradle.conversationRepository.setAgentStatus(
        sessionId,
        "processing",
        userMessage.id,
      );

      // Get or create game if needed
      let gameId = conversation.gameId;
      let gameSlug: string | null = null;

      if (!gameId) {
        // Create game on first message
        const gameResult = await createGame(
          {
            gameRepository: context.cradle.gameRepository,
            gameVersionRepository: context.cradle.gameVersionRepository,
            conversationRepository: context.cradle.conversationRepository,
          },
          {
            sessionId,
            userId,
          },
        );
        gameId = gameResult.gameId;
        gameSlug = gameResult.slug;

        // Broadcast game_created event
        await context.cradle.matchEventBroadcaster.publish(agentChannel(sessionPublicId), {
          type: "game_created",
          data: { gameId, slug: gameSlug },
        });
      } else {
        // Get existing game slug
        const game = await context.cradle.gameRepository.findById(gameId);
        gameSlug = game?.slug || null;
      }

      const conversationMeta = conversation.metadata as Record<string, unknown> | null;
      const agentType = (conversationMeta?.agentType as string) || undefined;

      await sendAgentTurn({
        sessionId,
        userId,
        userMessage: content,
        userMessageId: userMessage.id,
        modelKey: modelKey || DEFAULT_LOOM_AGENT_MODEL_KEY,
        effort: effort || DEFAULT_LOOM_AGENT_EFFORT,
        disableThinking: context.user.admin === true && disableThinking === true,
        agentType,
        gameId,
      });

      return {
        success: true,
        userMessageId: userMessage.id,
        gameId,
        gameSlug,
      };
    }),

  /**
   * Generate a presigned URL for uploading a chat image to S3.
   */
  generateChatImageUploadUrl: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        contentType: z.enum(["image/jpeg", "image/png", "image/gif", "image/webp"]),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        uploadUrl: z.string(),
        imageUrl: z.string(),
      }),
    )
    .handler(async ({ input, context }) => {
      const sessionPublicId = context.conversation.publicId;
      const { contentType } = input;

      const extensionMap = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/gif": "gif",
        "image/webp": "webp",
      } as const;
      const extension = extensionMap[contentType];
      const uuid = crypto.randomUUID();
      const key = `sessions/${sessionPublicId}/chat-images/${uuid}.${extension}`;

      const uploadUrl = await context.cradle.s3Service.generateSignedUploadUrl(key, contentType);
      const imageUrl = context.cradle.s3Service.getAssetUrl(key);

      return { uploadUrl, imageUrl };
    }),

  /**
   * Trigger a retry of the last failed message via Inngest.
   * Events are received via the unified SSE endpoint (events.subscribe with agent-session channel).
   */
  triggerAgentRetry: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(z.object({ success: z.boolean(), userMessageId: z.number() }))
    .handler(async ({ context }) => {
      const sessionId = context.conversation.id;
      const userId = context.user.id;

      const conversation = context.conversation;

      // Check rate limits before processing (skip for admins)
      if (!context.user.admin) {
        await context.cradle.rateLimitService.checkRateLimits({
          sessionId,
          userId,
          sessionTokenLimit: context.user.sessionTokenLimit,
          userTokenLimit: context.user.userTokenLimit,
        });
      }

      const metadata = conversation.metadata as ConversationMetadata | null;

      // Find the last user message
      const lastUserMessage =
        await context.cradle.loomMessageRepository.findLastUserMessage(sessionId);

      if (!lastUserMessage) {
        throw new ORPCError("BAD_REQUEST", { message: "No message to retry" });
      }

      // Check if there's an explicit error state
      if (metadata?.lastError) {
        if (!metadata.lastError.recoverable) {
          throw new ORPCError("BAD_REQUEST", { message: "This error cannot be retried" });
        }
      }

      // Clear the error state
      await context.cradle.conversationRepository.clearLastError(sessionId);

      const retryContent =
        "Your previous response was interrupted. Please continue from where you left off.";

      // Reuse existing retry message if the last user message is already one
      const retryMessage =
        lastUserMessage.content === retryContent
          ? lastUserMessage
          : await context.cradle.loomMessageRepository.create({
              sessionId,
              role: "user",
              content: retryContent,
              metadata: { internal: true },
            });

      await context.cradle.conversationRepository.setAgentStatus(
        sessionId,
        "processing",
        retryMessage.id,
      );

      const modelKey = metadata?.modelKey as (typeof LOOM_AGENT_MODEL_KEYS)[number] | undefined;
      const effort = metadata?.effort as string | undefined;
      const disableThinking = metadata?.disableThinking === true;
      const retryAgentType = metadata?.agentType as string | undefined;

      await sendAgentTurn({
        sessionId,
        userId,
        userMessage: retryContent,
        userMessageId: retryMessage.id,
        modelKey: modelKey || DEFAULT_LOOM_AGENT_MODEL_KEY,
        effort: effort || DEFAULT_LOOM_AGENT_EFFORT,
        disableThinking,
        agentType: retryAgentType,
        gameId: conversation.gameId,
      });

      return {
        success: true,
        userMessageId: retryMessage.id,
      };
    }),

  // ============================================================================
  // Agent Control Endpoints
  // ============================================================================

  /** Submit a snapshot from the frontend */
  submitSnapshot: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        screenshot: z.string(),
        gameState: z.record(z.string(), z.unknown()),
        viewingPlayer: z.number(),
        timestamp: z.string(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const sessionPublicId = context.conversation.publicId;
      const { sessionId: _sessionId, ...snapshotData } = input;
      await context.cradle.matchEventBroadcaster.publish(`snapshot:${sessionPublicId}`, {
        type: "snapshot_data",
        data: snapshotData as Record<string, unknown>,
      });
      return { success: true };
    }),

  /** Stop the agent if it's currently processing */
  stopAgent: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .handler(async ({ context }) => {
      const sessionId = context.conversation.id;
      const sessionPublicId = context.conversation.publicId;

      const existingMeta = (context.conversation.metadata as Record<string, unknown>) || {};
      await context.cradle.conversationRepository.updateMetadata(sessionId, {
        ...existingMeta,
        terminationReason: "user_stop",
        terminatedAt: new Date().toISOString(),
      });
      await context.cradle.conversationRepository.setAgentStatus(sessionId, "idle");

      await context.cradle.matchEventBroadcaster.publish(agentControlChannel(sessionPublicId), {
        type: "cancel",
      });

      // Also send Inngest cancellation to prevent future steps / retries
      await inngest.send([
        {
          name: "loom.agent.cancel",
          data: { sessionId },
        },
        {
          name: "loom.inference.cancel",
          data: { sessionId },
        },
      ]);

      logger.info("Agent stopped by user request and Inngest jobs cancelled", { sessionId });

      return { success: true };
    }),

  /**
   * Recreate the session's sandbox with the latest SDK version.
   * Creates a fresh sandbox, copies game files from DB, and triggers
   * agent migration if the SDK version changed.
   */
  resyncSandbox: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        success: z.boolean(),
        previousSdkVersion: z.string().nullable(),
        latestVersion: z.string(),
        agentTriggered: z.boolean(),
        error: z.string().nullable(),
      }),
    )
    .handler(async ({ context }) => {
      const sessionId = context.conversation.id;
      const conversation = context.conversation;
      const userId = context.user.id;
      const latestVersion = getLoomSdkVersion();

      let previousSdkVersion: string | null = null;
      let gameFiles: Record<string, string> = {};
      if (conversation.gameId) {
        const version = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
          conversation.gameId,
        );
        if (version) {
          previousSdkVersion = version.sdkVersion;
          gameFiles =
            version.files && typeof version.files === "object"
              ? (version.files as Record<string, string>)
              : {};
        }
      }

      const oldSandboxId = conversation.sandboxId;
      const sandbox = await context.cradle.sandboxService.connectOrCreate(null);
      await setupLoomSandbox(sandbox);

      if (Object.keys(gameFiles).length > 0) {
        await writeGameFiles(sandbox, gameFiles);
      }

      await context.cradle.conversationRepository.updateSandboxId(sessionId, sandbox.sandboxId);
      logger.info(`Sandbox updated: ${oldSandboxId ?? "(none)"} -> ${sandbox.sandboxId}`, {
        sessionId,
      });

      let agentTriggered = false;
      let error: string | null = null;

      if (previousSdkVersion && previousSdkVersion !== latestVersion) {
        const changelog = getChangelogBetween(previousSdkVersion, latestVersion);

        if (changelog.length > 0) {
          try {
            const migrationMessage = formatMigrationMessage(
              changelog,
              previousSdkVersion,
              latestVersion,
            );

            const userMessage = await context.cradle.loomMessageRepository.create({
              sessionId,
              role: "user",
              content: migrationMessage,
              metadata: { internal: true },
            });

            await context.cradle.conversationRepository.setAgentStatus(
              sessionId,
              "processing",
              userMessage.id,
            );

            const metadata = conversation.metadata as ConversationMetadata | null;
            const modelKey = metadata?.modelKey as
              | (typeof LOOM_AGENT_MODEL_KEYS)[number]
              | undefined;
            const effort = metadata?.effort as string | undefined;
            const disableThinking = metadata?.disableThinking === true;
            const migrationAgentType = metadata?.agentType;

            await sendAgentTurn({
              sessionId,
              userId,
              userMessage: migrationMessage,
              userMessageId: userMessage.id,
              modelKey: modelKey || DEFAULT_LOOM_AGENT_MODEL_KEY,
              effort: effort || DEFAULT_LOOM_AGENT_EFFORT,
              disableThinking: context.user.admin === true && disableThinking,
              agentType: migrationAgentType,
              gameId: conversation.gameId,
            });

            agentTriggered = true;
          } catch (err) {
            logger.error("Failed to trigger migration agent after sandbox refresh", {
              sessionId,
              error: err instanceof Error ? err.message : String(err),
            });
            error =
              "Updated to latest version, but automatic migration could not start. Try again.";
          }
        }
      }

      return { success: true, previousSdkVersion, latestVersion, agentTriggered, error };
    }),

  /**
   * Get the current SDK version running on the server and in the session's sandbox.
   */
  getSdkVersions: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        serverVersion: z.string(),
        gameSdkVersion: z.string().nullable(),
        hasGame: z.boolean(),
      }),
    )
    .handler(async ({ context }) => {
      const conversation = context.conversation;
      const serverVersion = getLoomSdkVersion();

      if (!conversation.gameId) {
        return { serverVersion, gameSdkVersion: null, hasGame: false };
      }

      const version = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
        conversation.gameId,
      );

      if (!version?.sdkVersion) {
        return { serverVersion, gameSdkVersion: null, hasGame: false };
      }

      return {
        serverVersion,
        gameSdkVersion: version.sdkVersion,
        hasGame: true,
      };
    }),

  // ============================================================================
  // Content Management - View game content data
  // ============================================================================

  /** List all content for a session's game */
  listContent: protectedRouter
    .input(z.object({ sessionId: SESSION_PUBLIC_ID_SCHEMA }))
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        gameSlug: z.string().nullable(),
        playStyle: z.enum(["standard", "daily"]).nullable(),
        contentTypes: z.array(z.string()),
        items: z.array(
          z.object({
            id: z.number(),
            contentType: z.string(),
            key: z.string().nullable(),
            createdAt: z.date(),
            preview: z.string(),
          }),
        ),
        playerContent: z.array(
          z.object({
            id: z.number(),
            playerId: z.string(),
            contentType: z.string(),
            key: z.string().nullable(),
            createdAt: z.date(),
            preview: z.string(),
          }),
        ),
      }),
    )
    .handler(async ({ context }) => {
      const conversation = context.conversation;

      if (!conversation.gameId) {
        return { gameSlug: null, playStyle: null, contentTypes: [], items: [], playerContent: [] };
      }

      const game = await context.cradle.gameRepository.findById(conversation.gameId);
      if (!game) {
        return { gameSlug: null, playStyle: null, contentTypes: [], items: [], playerContent: [] };
      }

      // Extract content type keys from manifest
      const manifestContent = (game.manifest as Record<string, unknown>)?.content as
        | Record<string, unknown>
        | undefined;
      const contentTypes = manifestContent ? Object.keys(manifestContent) : [];

      const rows = await context.cradle.loomGameContentRepository.listAll(game.id);
      const playerRows = await context.cradle.loomGameContentRepository.listAllPlayerContent(
        game.id,
      );

      const items = rows.map((row) => ({
        id: row.id,
        contentType: row.contentType,
        key: row.key,
        createdAt: row.createdAt,
        preview: summarizeContent(row.content),
      }));

      const playerContent = playerRows.map((row) => ({
        id: row.id,
        playerId: row.playerId!,
        contentType: row.contentType,
        key: row.key,
        createdAt: row.createdAt,
        preview: summarizeContent(row.content),
      }));

      return {
        gameSlug: game.slug,
        playStyle: game.manifest.playStyle ?? null,
        contentTypes,
        items,
        playerContent,
      };
    }),

  /** Get specific content by ID */
  getContent: protectedRouter
    .input(z.object({ contentId: z.number() }))
    .output(
      z.object({
        id: z.number(),
        gameId: z.number(),
        contentType: z.string(),
        key: z.string().nullable(),
        content: z.unknown(),
        createdAt: z.date(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { contentId } = input;

      const result = await context.cradle.loomGameContentRepository.getById(contentId);

      if (!result) {
        throw new Error(`Content not found: ${contentId}`);
      }

      return {
        id: result.id,
        gameId: result.gameId,
        contentType: result.contentType,
        key: result.key,
        content: result.content,
        createdAt: result.createdAt,
      };
    }),

  /** Get content schema for a game's content type */
  getContentSchema: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        contentType: z.string(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        contentType: z.string(),
        description: z.string().nullable(),
        jsonSchema: z.record(z.string(), z.unknown()).nullable(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { contentType } = input;
      const conversation = context.conversation;

      if (!conversation.gameId) {
        throw new Error("No game exists for this session");
      }

      const game = await context.cradle.gameRepository.findById(conversation.gameId);
      if (!game) {
        throw new Error("Game not found");
      }

      const manifest = game.manifest as Record<string, unknown> | null;
      const contentManifest = manifest?.content as Record<
        string,
        { description?: string; jsonSchema?: Record<string, unknown> }
      > | null;

      const contentDef = contentManifest?.[contentType];

      return {
        contentType,
        description: contentDef?.description ?? null,
        jsonSchema: contentDef?.jsonSchema ?? null,
      };
    }),

  /** Update content by ID */
  updateContent: protectedRouter
    .input(
      z.object({
        contentId: z.number(),
        content: z.unknown(),
      }),
    )
    .output(
      z.object({
        id: z.number(),
        contentType: z.string(),
        key: z.string().nullable(),
        content: z.unknown(),
      }),
    )
    .handler(async ({ input, context }) => {
      const { contentId, content } = input;

      const result = await context.cradle.loomGameContentRepository.updateContent(
        contentId,
        content,
      );

      return {
        id: result.id,
        contentType: result.contentType,
        key: result.key,
        content: result.content,
      };
    }),

  /** Bulk upsert content for a session's game */
  bulkUpsertContent: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        items: z.array(
          z.object({
            contentType: z.string(),
            key: z.string().nullable(),
            content: z.unknown(),
          }),
        ),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        items: z.array(
          z.object({
            id: z.number(),
            contentType: z.string(),
            key: z.string().nullable(),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      const { items } = input;
      const conversation = context.conversation;

      if (!conversation.gameId) {
        throw new Error("No game exists for this session");
      }

      const results = await context.cradle.loomGameContentRepository.bulkUpsert(
        items.map((item) => ({
          gameId: conversation.gameId!,
          contentType: item.contentType,
          key: item.key,
          content: item.content,
          isSeeded: true,
        })),
      );

      return {
        items: results.map((r) => ({
          id: r.id,
          contentType: r.contentType,
          key: r.key,
        })),
      };
    }),

  /** Generate next sequential content using Gemini */
  generateNextContent: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        contentId: z.number(),
        count: z.number().min(1).max(10).default(1),
        targetDate: z.string().optional(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        items: z.array(
          z.object({
            id: z.number(),
            contentType: z.string(),
            key: z.string().nullable(),
            content: z.unknown(),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      return await context.cradle.contentGenerationService.generateNextContent({
        ...input,
        sessionId: context.conversation.id,
      });
    }),

  /** Preview content - generates content without saving to database */
  previewContent: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        contentType: z.string(),
        count: z.number().min(1).max(14).default(7),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        items: z.array(
          z.object({
            date: z.string(),
            content: z.unknown(),
            isExisting: z.boolean(),
            existingId: z.number().optional(),
          }),
        ),
      }),
    )
    .handler(async ({ input, context }) => {
      return await context.cradle.contentGenerationService.previewContent({
        ...input,
        sessionId: context.conversation.id,
      });
    }),

  /** Get demonstrations (curated examples) for a content type */
  getDemonstrations: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        contentType: z.string(),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        demonstrations: z.array(z.unknown()),
      }),
    )
    .handler(async ({ input, context }) => {
      return await context.cradle.contentGenerationService.getContentDemonstrations({
        ...input,
        sessionId: context.conversation.id,
      });
    }),

  /** Set demonstrations (curated examples) for a content type */
  setDemonstrations: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        contentType: z.string(),
        demonstrations: z.array(z.unknown()),
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        count: z.number(),
      }),
    )
    .handler(async ({ input, context }) => {
      return await context.cradle.contentGenerationService.setContentDemonstrations({
        ...input,
        sessionId: context.conversation.id,
      });
    }),

  /** Submit studio feedback */
  submitFeedback: protectedRouter
    .input(
      z.object({
        feedbackText: z.string().min(1).max(5000),
        sessionId: SESSION_PUBLIC_ID_SCHEMA.nullable(),
        gameId: z.number().nullable(),
        matchId: z.number().nullable(),
        matchState: z.record(z.string(), z.unknown()).nullable(),
        renderer: z.enum(["web", "mweb"]).nullable(),
        viewMode: z.enum(["chat", "data", "game", "assets", "publish"]).nullable(),
      }),
    )
    .output(z.object({ feedbackId: z.number(), message: z.string() }))
    .handler(async ({ input, context }) => {
      const user = context.user;
      const conversation = input.sessionId
        ? await context.cradle.conversationRepository.findByPublicId(input.sessionId)
        : null;

      // Create feedback record
      const feedback = await context.cradle.loomFeedbackRepository.create({
        sessionId: conversation?.id ?? null,
        userId: user.id,
        source: "user",
        feedbackText: input.feedbackText,
        gameId: input.gameId,
        matchId: input.matchId,
        matchState: input.matchState,
        renderer: input.renderer,
        viewMode: input.viewMode,
      });

      // Get game title if we have a gameId
      let gameTitle: string | null = null;
      if (input.gameId) {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        gameTitle = game?.title ?? null;
      }

      // Process with agent to generate title/description (fire and forget)
      processFeedbackWithAgent({
        feedbackId: feedback.id,
        feedbackText: input.feedbackText,
        sessionId: conversation?.id ?? null,
        gameId: input.gameId,
        gameTitle,
        matchId: input.matchId,
        renderer: input.renderer,
        viewMode: input.viewMode,
        userName: user.username ?? user.name,
        userEmail: user.email,
        loomFeedbackRepository: context.cradle.loomFeedbackRepository,
        loomMessageRepository: context.cradle.loomMessageRepository,
      }).catch((err) => {
        logger.error("Failed to process feedback with agent", {
          error: err,
          feedbackId: feedback.id,
        });
      });

      return {
        feedbackId: feedback.id,
        message: "Thanks for the feedback!",
      };
    }),

  /** Report a capability gap (called by agent when it can't fulfill a request) */
  reportCapabilityGap: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        gameId: z.number().nullable(),
        lastUserMessage: z.string(),
        requestSummary: z.string(),
        decision: z.enum(["declined", "close_enough"]),
        gapType: z.enum(["platform", "component", "service", "other"]),
        gapDescription: z.string(),
        suggestedAdditions: z.string().optional(),
        alternativeOffered: z.string().optional(),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const user = context.user;

      // Get game title if we have a gameId
      let gameTitle: string | null = null;
      if (input.gameId) {
        const game = await context.cradle.gameRepository.findById(input.gameId);
        gameTitle = game?.title ?? null;
      }

      // Send to Slack (fire and forget)
      void slack
        .notifyCapabilityGap({
          sessionId: input.sessionId,
          gameId: input.gameId,
          gameTitle,
          userName: user.username ?? user.name,
          userEmail: user.email,
          lastUserMessage: input.lastUserMessage,
          requestSummary: input.requestSummary,
          decision: input.decision,
          gapType: input.gapType,
          gapDescription: input.gapDescription,
          suggestedAdditions: input.suggestedAdditions,
          alternativeOffered: input.alternativeOffered,
        })
        .catch(() => {});

      return { success: true };
    }),

  /** Get model prices for cost calculation */
  getModelPrices: protectedRouter
    .input(z.void())
    .output(
      z.array(
        z.object({
          modelKey: z.string(),
          input: z.string(),
          output: z.string(),
          cacheWrites: z.string(),
          cacheReads: z.string(),
        }),
      ),
    )
    .handler(async ({ context }) => {
      const prices = await context.cradle.modelPricesRepository.findAll();
      return prices.map((p) => ({
        modelKey: p.modelKey,
        input: p.input,
        output: p.output,
        cacheWrites: p.cacheWrites,
        cacheReads: p.cacheReads,
      }));
    }),

  /** Reset play data for a game: restore seeded content, delete runtime content + player content */
  resetPlayData: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
      }),
    )
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(
      z.object({
        restored: z.number(),
        deleted: z.number(),
      }),
    )
    .handler(async ({ context }) => {
      const conversation = context.conversation;
      if (!conversation.gameId) {
        throw new Error("No game exists for this session");
      }

      return await context.cradle.loomGameContentRepository.resetPlayData(conversation.gameId);
    }),

  /** Toggle dev mode for a session (admin only) */
  updateSessionDevMode: protectedRouter
    .input(
      z.object({
        sessionId: SESSION_PUBLIC_ID_SCHEMA,
        devMode: z.boolean(),
      }),
    )
    .use(requireAdmin)
    .use(canAccessLoomSession, (input) => input.sessionId)
    .output(z.object({ devMode: z.boolean() }))
    .handler(async ({ input, context }) => {
      const conversation = context.conversation;
      const sessionId = conversation.id;
      const currentMetadata = (conversation.metadata as ConversationMetadata) || {};
      const updatedMetadata = { ...currentMetadata, devMode: input.devMode };

      await context.cradle.conversationRepository.updateMetadata(sessionId, updatedMetadata);

      return { devMode: input.devMode };
    }),
});

// ============================================================================
// Feedback Processing
// ============================================================================

interface ProcessFeedbackParams {
  feedbackId: number;
  feedbackText: string;
  sessionId: number | null;
  gameId: number | null;
  gameTitle: string | null;
  matchId: number | null;
  renderer: string | null;
  viewMode: string | null;
  userName: string;
  userEmail: string;
  loomFeedbackRepository: LoomFeedbackRepository;
  loomMessageRepository: LoomMessageRepository;
}

/**
 * Process feedback with agent annotation (async, fire-and-forget).
 * Uses the agent's prompt + session context to generate title/description.
 */
async function processFeedbackWithAgent(params: ProcessFeedbackParams): Promise<void> {
  const {
    feedbackId,
    feedbackText,
    sessionId,
    gameId,
    gameTitle,
    matchId,
    renderer,
    viewMode,
    userName,
    userEmail,
    loomFeedbackRepository,
    loomMessageRepository,
  } = params;

  // Generate annotation using LLM with full session context
  const annotation = await generateFeedbackAnnotation({
    feedbackText,
    sessionId,
    gameTitle,
    renderer,
    viewMode,
    matchId,
    loomMessageRepository,
  });

  // Update feedback with generated content
  await loomFeedbackRepository.update(feedbackId, {
    title: annotation.title,
    description: annotation.description,
  });

  // Send to Slack
  await slack.notifyStudioFeedback({
    feedbackId,
    feedbackText,
    title: annotation.title,
    description: annotation.description,
    source: "user",
    userName,
    userEmail,
    sessionId,
    gameId,
    gameTitle,
    matchId,
    renderer,
    viewMode,
  });
}

interface FeedbackAnnotation {
  title: string;
  description: string;
}

interface GenerateAnnotationParams {
  feedbackText: string;
  sessionId: number | null;
  gameTitle: string | null;
  renderer: string | null;
  viewMode: string | null;
  matchId: number | null;
  loomMessageRepository: LoomMessageRepository;
}

/**
 * Generate feedback annotation using LLM with session context.
 */
async function generateFeedbackAnnotation(
  params: GenerateAnnotationParams,
): Promise<FeedbackAnnotation> {
  const { feedbackText, sessionId, gameTitle, renderer, viewMode, matchId, loomMessageRepository } =
    params;

  // Load all session messages for context (excluding duplicates from summarization)
  let conversationContext = "";
  if (sessionId) {
    const messages = await loomMessageRepository.findBySessionId(sessionId);
    if (messages.length > 0) {
      conversationContext = messages
        .filter((m) => {
          if (m.role === "tool") return false;
          // Skip internal (raw) messages - use summarized versions for user-facing context
          const meta = m.metadata as { internal?: boolean } | null;
          return !meta?.internal;
        })
        .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
        .join("\n\n");
    }
  }

  // Build context summary
  const contextParts: string[] = [];
  if (gameTitle) contextParts.push(`Game: "${gameTitle}"`);
  if (viewMode) contextParts.push(`View: ${viewMode}`);
  if (renderer) contextParts.push(`Renderer: ${renderer === "mweb" ? "mobile" : "desktop"}`);
  if (matchId) contextParts.push(`Active match: #${matchId}`);

  const systemPrompt = buildPrompt();

  // Build messages for LLM
  const messages: ConversationMessage[] = [
    {
      type: "system",
      content: systemPrompt,
      cached: true,
    },
  ];

  // Add conversation history if available
  if (conversationContext) {
    messages.push({
      type: "user",
      content: `[Previous conversation for context]\n\n${conversationContext}`,
    });
    messages.push({
      type: "assistant_only",
      content:
        "I understand the context from this conversation. I'm ready to help analyze feedback.",
    });
  }

  // Add the feedback annotation request
  const annotationPrompt = `[INTERNAL - FEEDBACK ANNOTATION REQUEST]

A user submitted feedback while using the studio. Your task is to provide a concise technical annotation for the dev team.

User Feedback:
"${feedbackText}"

Context:
${contextParts.length > 0 ? contextParts.join("\n") : "No additional context available"}

Provide:
1. **title**: Brief summary (5-10 words)
2. **description**: Structured notes for the dev team using this format:
   - What they were doing (1 line)
   - What the feedback is about (1-2 lines)  
   - Any relevant context from conversation (if applicable)

Keep it scannable - use short lines, not paragraphs. This appears in Slack.

Respond with JSON only:
{"title": "...", "description": "..."}`;

  messages.push({ type: "user", content: annotationPrompt });

  // Call LLM
  const response = await createCompletion({
    messages,
    model: MODELS.CLAUDE_4_SONNET,
    maxTokens: 500,
    temperature: 0.3,
  });

  // Parse response
  const content = response.message.content.trim();

  // Try to extract JSON from response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("No JSON found in LLM response");
  }

  const parsed = JSON.parse(jsonMatch[0]) as { title?: string; description?: string };

  if (!parsed.title || !parsed.description) {
    throw new Error("Invalid annotation response structure");
  }

  return {
    title: parsed.title,
    description: parsed.description,
  };
}

/**
 * Create a brief summary of content for listing.
 */
function summarizeContent(content: unknown): string {
  if (!content || typeof content !== "object") {
    return "Empty";
  }

  const obj = content as Record<string, unknown>;

  // Card deck
  if (Array.isArray(obj.cards)) {
    return `${obj.cards.length} cards`;
  }

  // Challenge with items
  if (obj.challenge && Array.isArray(obj.items)) {
    const challenge = obj.challenge as Record<string, unknown>;
    const answer = challenge.answer || "?";
    return `Challenge: "${answer}" with ${obj.items.length} clues`;
  }

  // Challenges array
  if (Array.isArray(obj.challenges)) {
    return `${obj.challenges.length} challenges`;
  }

  // Generic
  const keys = Object.keys(obj);
  return keys.length > 0 ? `{${keys.join(", ")}}` : "Empty object";
}
