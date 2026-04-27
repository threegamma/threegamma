import { createHash } from "node:crypto";
import type { GameRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type { LeaderboardMode } from "@fifth-door/schemas";
import {
  captureEvent,
  extractS3Key,
  getDailyGameTargetDate,
  isS3Url,
  Platform,
} from "@fifth-door/utils";
import { ORPCError } from "@orpc/server";
import { Hono } from "hono";
import { sql } from "kysely";
import { z } from "zod";
import { container } from "../container";

import { getNextBotPlayer, processMatchCompleteEvent } from "../lib/matchHelpers";
import { captureErrorToSentry } from "../lib/sentry";
import { createMatchWithLobby } from "../services/LoomMatchService";

export const externalRoutes = new Hono();

// Zod schemas for external post endpoints
const CREATE_EXTERNAL_POST_SCHEMA = z
  .object({
    postId: z.string().min(1),
    date: z.string().min(1),
    gameSlug: z.string().min(1),
    platform: z.string().min(1),
    subredditName: z.string().optional(),
  })
  .refine((data) => data.platform !== "reddit" || data.subredditName !== undefined, {
    message: "subredditName is required for reddit platform",
    path: ["subredditName"],
  });

const GET_PREVIOUS_POSTS_QUERY_SCHEMA = z.object({
  gameSlug: z.string().min(1),
  currentDate: z.string().min(1),
  platform: z.string().min(1),
  subredditName: z.string().min(1).optional(),
  userId: z.string().min(1).optional(),
  limit: z
    .union([z.string(), z.undefined()])
    .optional()
    .transform((val) => {
      if (!val) return 5;
      const parsed = Number.parseInt(val, 10);
      return Number.isNaN(parsed) ? 5 : parsed;
    })
    .pipe(z.number().min(1).max(10)),
});

const EXTERNAL_ANALYTICS_SCHEMA = z.object({
  userId: z.string().min(1),
  event: z.string().min(1),
  properties: z.record(z.string(), z.unknown()).optional(),
  subredditName: z.string().min(1).optional(),
  postId: z.string().min(1).optional(),
});

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

// API key authentication middleware for external routes
// API keys are per-subreddit and stored as hashes in subreddit_game_mappings
externalRoutes.use("/*", async (c, next) => {
  // Iconify proxy is fetched by game iframes at runtime — no API key available in that context
  if (c.req.path.startsWith("/api/external/iconify")) {
    return next();
  }

  const apiKey = c.req.header("X-API-Key") || c.req.header("Authorization")?.replace("Bearer ", "");

  if (!apiKey) {
    logger.warn("External route accessed without API key", {
      path: c.req.path,
      method: c.req.method,
    });
    return c.json({ error: "API key is required" }, 401);
  }

  // TEMPORARY: Legacy fallback for migration - remove after all subreddits migrated to per-subreddit keys
  const legacyKey = process.env.REDDIT_API_KEY;
  if (legacyKey && apiKey === legacyKey) {
    await next();
    return;
  }

  if (!apiKey.startsWith("fd_")) {
    logger.warn("External route accessed with invalid API key format", {
      path: c.req.path,
      method: c.req.method,
    });
    return c.json({ error: "Invalid API key" }, 401);
  }

  const apiKeyHash = hashApiKey(apiKey);
  const subredditGameMappingRepository = container.resolve("subredditGameMappingRepository");
  const mapping = await subredditGameMappingRepository.findByApiKeyHash(apiKeyHash);

  if (!mapping) {
    logger.warn("External route accessed with unknown API key", {
      path: c.req.path,
      method: c.req.method,
    });
    return c.json({ error: "Invalid API key" }, 401);
  }

  // Auto-verify on first successful request
  if (mapping.status === "pending") {
    await subredditGameMappingRepository.markVerifiedByApiKeyHash(apiKeyHash);
    logger.info("Auto-verified subreddit mapping on first API request", {
      subredditName: mapping.subredditName,
      gameSlug: mapping.gameSlug,
    });
  }

  await next();
});

// External user initialization endpoint
// Used for creating users from external platforms (Reddit, etc.)
externalRoutes.post("/users", async (c) => {
  try {
    const body = await c.req.json();
    const { externalId, username, authProvider, snoovatarUrl } = body;

    if (!externalId || typeof externalId !== "string") {
      return c.json({ error: "externalId is required" }, 400);
    }

    if (!username || typeof username !== "string") {
      return c.json({ error: "username is required" }, 400);
    }

    if (!authProvider || typeof authProvider !== "string") {
      return c.json({ error: "authProvider is required" }, 400);
    }

    // Prevent creating internal users through this endpoint
    if (authProvider === "fifthdoor") {
      return c.json(
        {
          error:
            "Cannot create internal users through this endpoint. Use Better Auth for 'fifthdoor' users.",
        },
        400,
      );
    }

    const userRepository = container.resolve("userRepository");

    const user = await userRepository.findOrCreateExternalUser({
      externalId,
      username,
      authProvider,
      avatarUrl: typeof snoovatarUrl === "string" ? snoovatarUrl : undefined,
    });

    if (!user) {
      return c.json({ error: "Failed to create or find user" }, 500);
    }

    // Track event for analytics
    const isNewUser = user.createdAt.getTime() === user.updatedAt.getTime();
    captureEvent({
      distinctId: user.id,
      event: isNewUser ? "external_user_created" : "external_user_initialized",
      platform: Platform.REDDIT,
      properties: {
        auth_provider: authProvider,
        username,
        user_id: user.id,
      },
    });

    // Return user with all required fields
    // Type assertion needed because returningAll() includes authProvider but TypeScript type may not be updated
    const userWithAuthProvider = user as typeof user & { authProvider?: string };
    const resolvedAuthProvider = userWithAuthProvider.authProvider ?? authProvider;

    interface UserResponse {
      id: string;
      name: string;
      email: string;
      emailVerified: boolean;
      authProvider: string;
      createdAt: Date;
      updatedAt: Date;
      image: string | null;
      username: string | null;
      avatarUrl: string | null;
      tableColor: string | null;
      settings: { showInLeaderboard?: boolean };
    }

    const response: UserResponse = {
      id: userWithAuthProvider.id,
      name: userWithAuthProvider.name,
      email: userWithAuthProvider.email,
      emailVerified: userWithAuthProvider.emailVerified,
      authProvider: resolvedAuthProvider,
      createdAt: userWithAuthProvider.createdAt,
      updatedAt: userWithAuthProvider.updatedAt,
      image: userWithAuthProvider.image ?? null,
      username: userWithAuthProvider.username ?? null,
      avatarUrl: userWithAuthProvider.avatarUrl ?? null,
      tableColor: userWithAuthProvider.tableColor ?? null,
      settings: (userWithAuthProvider.settings as { showInLeaderboard?: boolean }) ?? {},
    };

    return c.json(response);
  } catch (error) {
    logger.error("External user initialization error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Proxy analytics events from Reddit runtime to PostHog through API server
externalRoutes.post("/analytics", async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = EXTERNAL_ANALYTICS_SCHEMA.safeParse(body);

    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0];
      return c.json(
        {
          error: firstError?.message || "Validation failed",
          issues: validationResult.error.issues,
        },
        400,
      );
    }

    const { userId, event, properties, subredditName, postId } = validationResult.data;

    const analyticsProperties: Record<string, unknown> = {
      ...(properties ?? {}),
    };

    if (subredditName) {
      analyticsProperties.subreddit = subredditName;
    }
    if (postId) {
      analyticsProperties.postId = postId;
    }

    captureEvent({
      distinctId: userId,
      event,
      platform: Platform.REDDIT,
      properties: analyticsProperties,
    });

    return c.json({ status: "ok" });
  } catch (error) {
    logger.error("External analytics error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Update user settings (e.g., leaderboard opt-in)
externalRoutes.patch("/users/:userId/settings", async (c) => {
  try {
    const userId = c.req.param("userId");
    const body = await c.req.json();
    const { showInLeaderboard } = body;

    if (!userId || typeof userId !== "string") {
      return c.json({ error: "userId is required" }, 400);
    }

    // Validate showInLeaderboard is a boolean if provided
    if (showInLeaderboard !== undefined && typeof showInLeaderboard !== "boolean") {
      return c.json({ error: "showInLeaderboard must be a boolean" }, 400);
    }

    const userRepository = container.resolve("userRepository");

    // Build settings object with only provided fields
    const settingsUpdate: { showInLeaderboard?: boolean } = {};
    if (showInLeaderboard !== undefined) {
      settingsUpdate.showInLeaderboard = showInLeaderboard;
    }

    const result = await userRepository.updateSettings(userId, settingsUpdate);

    if (!result) {
      return c.json({ error: "User not found" }, 404);
    }

    logger.info("User settings updated", { userId, settings: result.settings });

    return c.json({
      id: result.id,
      settings: result.settings,
    });
  } catch (error) {
    logger.error("External user settings update error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Helper function to resolve gameId from gameSlug
async function resolveGameIdFromSlug(
  gameRepository: GameRepository,
  gameSlug: string,
): Promise<number> {
  const game = await gameRepository.findBySlug(gameSlug);
  if (!game) {
    throw new Error(`Game not found: ${gameSlug}`);
  }
  return game.id;
}

// Get game info by slug (for splash screen - returns gameVersionId for asset loading)
externalRoutes.get("/games/info", async (c) => {
  try {
    const gameSlug = c.req.query("gameSlug");

    if (!gameSlug || typeof gameSlug !== "string") {
      return c.json({ error: "gameSlug is required" }, 400);
    }

    const gameRepository = container.resolve("gameRepository");
    const gameVersionRepository = container.resolve("gameVersionRepository");
    const s3Service = container.resolve("s3Service");

    const game = await gameRepository.findBySlug(gameSlug);
    if (!game) {
      return c.json({ error: `Game not found: ${gameSlug}` }, 404);
    }

    const gameVersion = await gameVersionRepository.findLatestActiveByGameId(game.id);
    if (!gameVersion) {
      return c.json({ error: "No active game version found" }, 404);
    }

    // Convert cover image to data URL for Reddit (can't fetch external domains)
    let coverImageDataUrl: string | null = null;
    if (game.coverImageUrl) {
      try {
        const key = extractS3Key(game.coverImageUrl);
        coverImageDataUrl = await s3Service.downloadAsDataUrl(key);
      } catch (error) {
        logger.error("Error converting cover image to data URL:", error);
      }
    }

    return c.json({
      gameId: game.id,
      gameVersionId: gameVersion.id,
      title: game.title,
      slug: game.slug,
      subtitle: game.subtitle,
      coverImageDataUrl,
      gameRules: game.manifest.description,
      startScreenConfig: game.startScreenConfig
        ? (game.startScreenConfig as {
            titleAnimation?: string;
            buttonAnimation?: string;
          })
        : null,
      showVictoryScreen: game.manifest.showVictoryScreen ?? true,
    });
  } catch (error) {
    logger.error("External games/info error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get active match data for a user and game
// Returns game state, actions, and layout in the format needed for rendering
externalRoutes.get("/matches/active", async (c) => {
  try {
    const userId = c.req.query("userId");
    const gameSlug = c.req.query("gameSlug");
    const targetDate = c.req.query("targetDate");
    const contentKey = c.req.query("contentKey");

    if (!userId || typeof userId !== "string") {
      return c.json({ error: "userId is required" }, 400);
    }

    if (!gameSlug || typeof gameSlug !== "string") {
      return c.json({ error: "gameSlug is required" }, 400);
    }

    const gameRepository = container.resolve("gameRepository");
    const matchRepository = container.resolve("matchRepository");
    const simulator = container.resolve("simulator");

    const resolvedGameId = await resolveGameIdFromSlug(gameRepository, gameSlug);

    const matchData = await matchRepository.findPlayableMatchByUserIdAndGameId(
      userId,
      resolvedGameId,
      typeof targetDate === "string" ? targetDate : undefined,
      typeof contentKey === "string" ? contentKey : undefined,
    );

    if (!matchData) {
      return c.json({ error: "No active match found for this user and game" }, 404);
    }

    const { matchId, playerSlot } = matchData;

    // Get match with game code for simulation
    const match = await matchRepository.findByIdWithGameCode(matchId);

    // Get gameParameters directly from database since schema strips it
    const database = container.resolve("database");
    const matchWithParams = await database
      .selectFrom("matches")
      .select(["gameParameters"])
      .where("id", "=", matchId)
      .executeTakeFirst();

    if (!match || !match.gameState) {
      return c.json({ error: "Match data not available" }, 404);
    }

    const { gameState } = await simulator.getPlayerMatchData({
      matchId,
      playerSlot,
    });

    // Determine if next player is a bot (for Reddit client to chain bot calls)
    const lobbyPlayerRepository = container.resolve("lobbyPlayerRepository");
    const lobby = await container
      .resolve("database")
      .selectFrom("lobbies")
      .select("id")
      .where("matchId", "=", matchId)
      .executeTakeFirst();

    const { nextPlayerIsBot, nextPlayerId } = lobby
      ? await getNextBotPlayer(matchId, lobby.id, lobbyPlayerRepository, simulator)
      : { nextPlayerIsBot: false, nextPlayerId: null };

    // Check if game is complete and get final timer value
    const isGameComplete = match.status === "completed";
    let gameTimerAccumulated: number | null = null;
    let gameResults: Array<{ playerId: number; outcome: string; score?: number }> | undefined;

    if (isGameComplete) {
      const matchResultsRepository = container.resolve("matchResultsRepository");
      const results = await matchResultsRepository.findByMatchId(matchId);
      if (results.length > 0) {
        // Get gameTimerAccumulated from first result (same for all players in a match)
        const firstResult = results[0];
        if (firstResult.gameTimerAccumulated != null) {
          gameTimerAccumulated = Number(firstResult.gameTimerAccumulated);
        }
        // Also include game results
        gameResults = results.map((r) => ({
          playerId: r.playerSlot,
          outcome: r.outcome,
          score: r.score != null ? Number(r.score) : undefined,
        }));
      }
    }

    // Get player names for completed games
    let playerNames: Record<number, string> | undefined;
    if (isGameComplete && lobby) {
      const players = await lobbyPlayerRepository.getPlayersByLobby(lobby.id);
      playerNames = {};
      for (const player of players) {
        playerNames[player.playerSlot] =
          player.botUsername || player.username || `Player ${player.playerSlot}`;
      }
    }

    // Extract targetDate from gameParameters for daily games
    // Use gameParameters from direct DB query since schema strips it
    let matchTargetDate: string | undefined;
    let gameParameters: unknown = matchWithParams?.gameParameters;

    // gameParameters is stored as JSON in DB, may need parsing
    if (typeof gameParameters === "string") {
      try {
        gameParameters = JSON.parse(gameParameters);
      } catch {
        // Ignore parse errors
      }
    }

    if (gameParameters && typeof gameParameters === "object" && gameParameters !== null) {
      const params = gameParameters as { targetDate?: string };
      if (typeof params.targetDate === "string") {
        matchTargetDate = params.targetDate;
      }
    }

    // Return data in format similar to mockGameData.ts
    const responseData = {
      gameState,
      matchId,
      playerId: playerSlot,
      gameVersionId: match.gameVersionId, // Include gameVersionId for asset URLs
      engine: match.engine, // Include engine type for client renderer selection
      nextPlayerIsBot,
      nextPlayerId,
      isGameComplete,
      gameTimerAccumulated,
      gameResults,
      playerNames,
      targetDate: matchTargetDate, // Include targetDate for daily games
    };
    return c.json(responseData);
  } catch (error) {
    logger.error("External match data error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Start a new match for a user and game
// Creates lobby, adds bots, starts match, and returns match data for rendering
externalRoutes.post("/matches/start", async (c) => {
  try {
    const body = await c.req.json();
    const { userId, gameSlug, targetDate, contentKey } = body;

    if (!userId || typeof userId !== "string") {
      return c.json({ error: "userId is required" }, 400);
    }

    if (!gameSlug || typeof gameSlug !== "string") {
      return c.json({ error: "gameSlug is required" }, 400);
    }

    const gameRepository = container.resolve("gameRepository");
    const matchRepository = container.resolve("matchRepository");

    const resolvedGameId = await resolveGameIdFromSlug(gameRepository, gameSlug);

    const game = await gameRepository.findById(resolvedGameId);
    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }

    const externalTargetDate =
      game.manifest.playStyle === "daily"
        ? targetDate && typeof targetDate === "string"
          ? targetDate
          : getDailyGameTargetDate()
        : undefined;

    const externalContentKey =
      contentKey && typeof contentKey === "string" ? contentKey : undefined;

    let matchId: number;
    let lobbyId: number;
    try {
      const result = await createMatchWithLobby(
        {
          gameVersionRepository: container.resolve("gameVersionRepository"),
          lobbyRepository: container.resolve("lobbyRepository"),
          lobbyPlayerRepository: container.resolve("lobbyPlayerRepository"),
          matchRepository,
          assetRepository: container.resolve("assetRepository"),
          simulator: container.resolve("simulator"),
          s3Service: container.resolve("s3Service"),
          redis: container.resolve("redis"),
          botTrigger: container.resolve("botTrigger"),
          matchEventBroadcaster: container.resolve("matchEventBroadcaster"),
        },
        {
          game,
          versionSource: "published",
          userId,
          playerCount: game.manifest.minPlayers,
          targetDate: externalTargetDate,
          contentKey: externalContentKey,
        },
      );
      matchId = result.matchId;
      lobbyId = result.lobbyId;
    } catch (err) {
      if (err instanceof ORPCError) {
        const status = err.code === "BAD_REQUEST" ? 400 : err.code === "NOT_FOUND" ? 404 : 500;
        return c.json({ error: err.message }, status);
      }
      const msg = err instanceof Error ? err.message : "Failed to start game";
      return c.json({ error: msg }, 500);
    }

    // Get match with game code for simulation
    const matchWithCode = await matchRepository.findByIdWithGameCode(matchId);

    if (!matchWithCode || !matchWithCode.gameState) {
      return c.json({ error: "Match data not available after creation" }, 500);
    }

    const simulator = container.resolve("simulator");
    const lobbyPlayerRepository = container.resolve("lobbyPlayerRepository");

    const { gameState } = await simulator.getPlayerMatchData({
      matchId,
      playerSlot: 1,
    });

    // Determine if next player is a bot (for Reddit client to chain bot calls)
    const { nextPlayerIsBot, nextPlayerId } = await getNextBotPlayer(
      matchId,
      lobbyId,
      lobbyPlayerRepository,
      simulator,
    );

    // Return data in same format as /matches/active
    return c.json({
      gameState,
      matchId,
      playerId: 1,
      gameVersionId: matchWithCode.gameVersionId,
      engine: matchWithCode.engine,
      nextPlayerIsBot,
      nextPlayerId,
      targetDate: externalTargetDate,
    });
  } catch (error) {
    logger.error("External start match error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Execute an action in a match
// Returns updated game state, actions, and layout after action execution
externalRoutes.post("/matches/execute-action", async (c) => {
  try {
    const body = await c.req.json();
    const { matchId, playerId, actionName, params } = body;

    if (!matchId || typeof matchId !== "number") {
      return c.json({ error: "matchId is required and must be a number" }, 400);
    }

    if (!playerId || typeof playerId !== "number") {
      return c.json({ error: "playerId is required and must be a number" }, 400);
    }

    if (!actionName || typeof actionName !== "string") {
      return c.json({ error: "actionName is required" }, 400);
    }

    const matchRepository = container.resolve("matchRepository");
    const simulator = container.resolve("simulator");
    const lobbyPlayerRepository = container.resolve("lobbyPlayerRepository");

    // Get match with game code for simulation
    const match = await matchRepository.findByIdWithGameCode(matchId);

    if (!match || !match.gameState) {
      return c.json({ error: "Match not found or not started" }, 404);
    }

    // Execute the action with Canvas adapter enabled for external routes
    const result = await simulator.executeAction({
      matchId,
      actionName,
      playerSlot: playerId,
      params: params || {},
    });

    if (!result.success) {
      return c.json(
        {
          success: false,
          message: result.message || "Action execution failed",
        },
        400,
      );
    }

    // Update match state if action was successful
    if (result.gameState) {
      await matchRepository.updateGameState(matchId, result.gameState);
    }

    // Process events generated by GameOrchestrator (e.g., match_complete)
    if (result.events && result.events.length > 0) {
      const gameRepository = container.resolve("gameRepository");
      const matchResultsRepository = container.resolve("matchResultsRepository");
      const matchEventBroadcaster = container.resolve("matchEventBroadcaster");

      logger.info(
        `🎯 Processing ${result.events.length} events for match ${matchId}:`,
        result.events.map((e) => e.type),
      );

      for (const event of result.events) {
        logger.info(`📝 Processing event:`, {
          matchId,
          type: event.type,
          data: event.data,
        });

        if (event.type === "match_complete") {
          logger.info(`🏁 Processing match_complete event for match ${matchId}`);
          try {
            const lobbyPlayerRepository = container.resolve("lobbyPlayerRepository");
            await processMatchCompleteEvent({
              event,
              matchId,
              gameState: result.gameState ?? null,
              params,
              matchRepository,
              gameRepository,
              matchResultsRepository,
              matchEventBroadcaster,
              lobbyPlayerRepository,
              userAchievementRepository: container.resolve("userAchievementRepository"),
              gameTagRepository: container.resolve("gameTagRepository"),
              database: container.resolve("database"),
            });
            logger.info(`✅ Successfully processed match_complete event for match ${matchId}`);
          } catch (error) {
            logger.error("❌ Failed to process match_complete event:", error);
            // Don't throw - continue to return the action result
          }
        }
      }
    }

    const { gameState } = await simulator.getPlayerMatchData({
      matchId,
      playerSlot: playerId,
    });

    // Include events in game state for clients without SSE (like Reddit app)
    // Events are extracted and cleared by the orchestrator, so we need to add them back
    const eventsArray = Array.isArray(result.events) ? result.events : [];
    const gameStateWithEvents = gameState
      ? {
          ...gameState,
          events: eventsArray,
        }
      : gameState;

    // Determine if next player is a bot (for Reddit client to chain bot calls)
    const lobby = await container
      .resolve("database")
      .selectFrom("lobbies")
      .select("id")
      .where("matchId", "=", matchId)
      .executeTakeFirst();

    const { nextPlayerIsBot, nextPlayerId } = lobby
      ? await getNextBotPlayer(matchId, lobby.id, lobbyPlayerRepository, simulator)
      : { nextPlayerIsBot: false, nextPlayerId: null };

    // Check if game is complete and get game results
    const updatedMatch = await matchRepository.findById(matchId);
    const isGameComplete = updatedMatch?.status === "completed";
    let gameResults: Array<{ playerId: number; outcome: string; score?: number }> | undefined;

    if (isGameComplete) {
      const matchResultsRepository = container.resolve("matchResultsRepository");
      const results = await matchResultsRepository.findByMatchId(matchId);
      if (results.length > 0) {
        // Include game results
        gameResults = results.map((r) => ({
          playerId: r.playerSlot,
          outcome: r.outcome,
          score: r.score != null ? Number(r.score) : undefined,
        }));
      }
    }

    // Get player names for completed games
    let playerNames: Record<number, string> | undefined;
    if (isGameComplete && lobby) {
      const players = await lobbyPlayerRepository.getPlayersByLobby(lobby.id);
      playerNames = {};
      for (const player of players) {
        playerNames[player.playerSlot] =
          player.botUsername || player.username || `Player ${player.playerSlot}`;
      }
    }

    // Return updated match data in same format as /matches/active
    return c.json({
      success: true,
      message: result.message || "Action executed successfully",
      gameState: gameStateWithEvents,
      matchId,
      playerId,
      nextPlayerIsBot,
      nextPlayerId,
      isGameComplete,
      gameResults,
      playerNames,
    });
  } catch (error) {
    logger.error("External execute action error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Submit a Loom input (text, options, etc.)
// This is a convenience wrapper around execute-action that formats the input correctly
externalRoutes.post("/matches/submit-input", async (c) => {
  try {
    const body = await c.req.json();
    const { matchId, playerId, inputId, value } = body;

    if (!matchId || typeof matchId !== "number") {
      return c.json({ error: "matchId is required and must be a number" }, 400);
    }

    if (!playerId || typeof playerId !== "number") {
      return c.json({ error: "playerId is required and must be a number" }, 400);
    }

    if (!inputId || typeof inputId !== "string") {
      return c.json({ error: "inputId is required and must be a string" }, 400);
    }

    if (value === undefined || value === null) {
      return c.json({ error: "value is required" }, 400);
    }

    const matchRepository = container.resolve("matchRepository");
    const matchResultsRepository = container.resolve("matchResultsRepository");
    const gameRepository = container.resolve("gameRepository");
    const lobbyPlayerRepository = container.resolve("lobbyPlayerRepository");
    const simulator = container.resolve("simulator");
    const matchEventBroadcaster = container.resolve("matchEventBroadcaster");

    const result = await simulator.executeAction({
      matchId,
      actionName: inputId,
      playerSlot: playerId,
      params: { data: value },
    });

    if (!result.success) {
      return c.json({ error: result.message || "Failed to submit input" }, 500);
    }

    // Process match_complete event if game ended
    if (result.events) {
      for (const event of result.events) {
        if (event.type === "match_complete") {
          try {
            await processMatchCompleteEvent({
              event,
              matchId,
              gameState: result.gameState,
              params: { value },
              matchRepository,
              gameRepository,
              matchResultsRepository,
              matchEventBroadcaster,
              lobbyPlayerRepository,
              userAchievementRepository: container.resolve("userAchievementRepository"),
              gameTagRepository: container.resolve("gameTagRepository"),
              database: container.resolve("database"),
            });
          } catch (error) {
            logger.error("❌ Failed to process match_complete event:", error);
          }
        }
      }
    }

    const { gameState } = await simulator.getPlayerMatchData({
      matchId,
      playerSlot: playerId,
    });

    // Determine game completion status
    const match = await matchRepository.findById(matchId);
    const isGameComplete = match?.status === "completed";

    // Get game results if complete (from database after match_complete event is processed)
    let gameResults: Array<{ playerId: number; outcome: string; score?: number }> | undefined;
    if (isGameComplete) {
      const results = await matchResultsRepository.findByMatchId(matchId);
      if (results.length > 0) {
        // Include game results
        gameResults = results.map((r) => ({
          playerId: r.playerSlot,
          outcome: r.outcome,
          score: r.score != null ? Number(r.score) : undefined,
        }));
      }
    }

    // Get player names
    const lobby = await container
      .resolve("database")
      .selectFrom("lobbies")
      .select("id")
      .where("matchId", "=", matchId)
      .executeTakeFirst();

    const playerNames: Record<number, string> = {};
    if (lobby) {
      const players = await lobbyPlayerRepository.getPlayersByLobby(lobby.id);
      for (const player of players) {
        playerNames[player.playerSlot] =
          player.botUsername || player.username || `Player ${player.playerSlot}`;
      }
    }

    // Include events in game state for clients without SSE (like Reddit app)
    const eventsArray = Array.isArray(result.events) ? result.events : [];
    const gameStateWithEvents = gameState ? { ...gameState, events: eventsArray } : null;

    return c.json({
      success: true,
      message: result.message || "Input submitted successfully",
      gameState: gameStateWithEvents,
      isGameComplete,
      gameResults,
      playerNames,
    });
  } catch (error) {
    logger.error("External submit input error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get leaderboard for a game
externalRoutes.get("/leaderboard", async (c) => {
  console.log("🏆🏆🏆 [Leaderboard] External API endpoint HIT 🏆🏆🏆");
  console.log("[Leaderboard] Query params:", c.req.query());

  try {
    const gameSlug = c.req.query("gameSlug");
    const limit = c.req.query("limit");
    const date = c.req.query("date");

    logger.info(`[Leaderboard] Request for gameSlug: ${gameSlug}, limit: ${limit}, date: ${date}`);

    if (!gameSlug || typeof gameSlug !== "string") {
      return c.json({ error: "gameSlug is required" }, 400);
    }

    const limitNum = limit ? parseInt(limit, 10) : 100;
    if (Number.isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
      return c.json({ error: "limit must be between 1 and 100" }, 400);
    }

    const leaderboardRepository = container.resolve("leaderboardRepository");
    const gameRepository = container.resolve("gameRepository");
    const s3Service = container.resolve("s3Service");

    const resolvedGameId = await resolveGameIdFromSlug(gameRepository, gameSlug);
    logger.info(`[Leaderboard] Resolved gameId: ${resolvedGameId} for slug: ${gameSlug}`);

    // Get game to determine leaderboard mode
    const game = await gameRepository.findById(resolvedGameId);
    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }

    const leaderboardMode = game.manifest.leaderboardMode as LeaderboardMode;
    const playStyle = game.manifest.playStyle;
    logger.info(`[Leaderboard] Game leaderboardMode: ${leaderboardMode}, playStyle: ${playStyle}`);

    // Handle games without leaderboard mode set
    if (!leaderboardMode || leaderboardMode === "none") {
      return c.json([]);
    }

    // Only apply date filter for daily games - standard games don't have targetDate
    const dateParam = playStyle === "daily" && typeof date === "string" ? date : undefined;
    logger.info(`[Leaderboard] Date filter: ${dateParam ?? "none"} (playStyle: ${playStyle})`);

    let entries:
      | Awaited<ReturnType<typeof leaderboardRepository.getCompetitiveLeaderboard>>
      | Awaited<ReturnType<typeof leaderboardRepository.getHighScoreLeaderboard>>
      | Awaited<ReturnType<typeof leaderboardRepository.getLowScoreLeaderboard>>
      | Awaited<ReturnType<typeof leaderboardRepository.getWinLossLeaderboard>>;
    switch (leaderboardMode) {
      case "competitive": {
        entries = await leaderboardRepository.getCompetitiveLeaderboard(resolvedGameId, limitNum);
        break;
      }
      case "high_score": {
        logger.info(
          `[Leaderboard] Querying high_score leaderboard for gameId: ${resolvedGameId}, limit: ${limitNum}, date: ${dateParam}`,
        );

        // Debug: count raw match results for this game
        const matchResultsRepository = container.resolve("matchResultsRepository");
        const rawResults = await matchResultsRepository.findByGameId(resolvedGameId, 10);
        logger.info(
          `[Leaderboard] Debug - Raw matchResults for gameId ${resolvedGameId}: ${rawResults.length} records`,
        );
        if (rawResults.length > 0) {
          logger.info(`[Leaderboard] Debug - Sample record:`, {
            userId: rawResults[0].userId,
            isBot: rawResults[0].isBot,
            score: rawResults[0].score,
            outcome: rawResults[0].outcome,
          });
        }

        entries = await leaderboardRepository.getHighScoreLeaderboard(
          resolvedGameId,
          limitNum,
          dateParam,
        );
        console.log(`🏆 [Leaderboard] High score query returned ${entries.length} entries`);
        logger.info(`[Leaderboard] High score query returned ${entries.length} entries`);
        break;
      }
      case "low_score": {
        entries = await leaderboardRepository.getLowScoreLeaderboard(
          resolvedGameId,
          limitNum,
          dateParam,
        );
        break;
      }
      case "win_loss": {
        entries = await leaderboardRepository.getWinLossLeaderboard(resolvedGameId, limitNum);
        break;
      }
      default:
        return c.json([]);
    }

    // Get list of uncached avatar filenames from query param
    // Only download data URLs for those (optimization - Reddit checks cache first)
    const uncachedParam = c.req.query("uncachedAvatars");
    const uncachedAvatars = uncachedParam ? new Set(uncachedParam.split(",")) : null;

    const entriesWithAvatars = await Promise.all(
      entries.map(async (entry) => {
        if (!entry.avatarUrl) {
          return { ...entry, avatarUrl: null, avatarFilename: null, avatarDataUrl: null };
        }

        // External URLs (snoovatars, etc.) - return as-is
        if (!isS3Url(entry.avatarUrl)) {
          return { ...entry, avatarFilename: null, avatarDataUrl: null };
        }

        // S3 URL - extract filename for cache key
        const key = extractS3Key(entry.avatarUrl);
        const filename = key.split("/").pop() ?? null;
        const signedUrl = await s3Service.generateSignedDownloadUrl(key);

        // Only download data URL if this avatar is in the uncached list
        // If uncachedAvatars is null (param not provided), download all (backwards compat)
        const needsDataUrl =
          uncachedAvatars === null || (filename && uncachedAvatars.has(filename));
        const dataUrl = needsDataUrl ? await s3Service.downloadAsDataUrl(key) : null;

        return {
          ...entry,
          avatarUrl: signedUrl,
          avatarFilename: filename,
          avatarDataUrl: dataUrl,
        };
      }),
    );

    return c.json(entriesWithAvatars);
  } catch (error) {
    logger.error("External leaderboard error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get game stats for splash screen (recent players + top score)
externalRoutes.get("/game-stats", async (c) => {
  try {
    const gameSlug = c.req.query("gameSlug");

    if (!gameSlug || typeof gameSlug !== "string") {
      return c.json({ error: "gameSlug is required" }, 400);
    }

    const gameRepository = container.resolve("gameRepository");
    const leaderboardRepository = container.resolve("leaderboardRepository");
    const s3Service = container.resolve("s3Service");

    const game = await gameRepository.findBySlug(gameSlug);
    if (!game) {
      return c.json({ error: "Game not found" }, 404);
    }

    // Get recent unique players (last 5 distinct users who played)
    const database = container.resolve("database");
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const recentPlayersResult = await database
      .selectFrom("matchResults as mr")
      .innerJoin("user as u", "u.id", "mr.userId")
      .select(["u.id", "u.name", "u.avatarUrl"])
      .where("mr.gameId", "=", game.id)
      .where("mr.isBot", "=", false)
      .where("mr.userId", "is not", null)
      .where("mr.createdAt", ">=", oneWeekAgo)
      .distinctOn("u.id")
      .orderBy("u.id")
      .limit(5)
      .execute();

    // Get count of unique players this week
    const weeklyCountResult = await database
      .selectFrom("matchResults as mr")
      .select(({ fn }) => fn.count("mr.userId").distinct().as("count"))
      .where("mr.gameId", "=", game.id)
      .where("mr.isBot", "=", false)
      .where("mr.userId", "is not", null)
      .where("mr.createdAt", ">=", oneWeekAgo)
      .executeTakeFirst();

    const weeklyPlayerCount = Number(weeklyCountResult?.count ?? 0);

    // Convert avatars to data URLs
    const recentPlayers = await Promise.all(
      recentPlayersResult.map(async (player) => {
        let avatarDataUrl: string | null = null;
        if (player.avatarUrl) {
          if (isS3Url(player.avatarUrl)) {
            try {
              const key = extractS3Key(player.avatarUrl);
              avatarDataUrl = await s3Service.downloadAsDataUrl(key);
            } catch {
              // Ignore avatar fetch errors
            }
          } else {
            // External URL (snoovatar) - can't convert, skip
            avatarDataUrl = null;
          }
        }
        return {
          id: player.id,
          username: player.name,
          avatarDataUrl,
        };
      }),
    );

    // Get top score from leaderboard
    const leaderboardMode = game.manifest.leaderboardMode as LeaderboardMode;
    let topPlayer: {
      username: string | null;
      avatarDataUrl: string | null;
      score: number;
    } | null = null;

    if (leaderboardMode === "high_score" || leaderboardMode === "low_score") {
      const entries =
        leaderboardMode === "high_score"
          ? await leaderboardRepository.getHighScoreLeaderboard(game.id, 1)
          : await leaderboardRepository.getLowScoreLeaderboard(game.id, 1);

      if (entries.length > 0) {
        const entry = entries[0];
        let avatarDataUrl: string | null = null;
        if (entry.avatarUrl && isS3Url(entry.avatarUrl)) {
          try {
            const key = extractS3Key(entry.avatarUrl);
            avatarDataUrl = await s3Service.downloadAsDataUrl(key);
          } catch {
            // Ignore
          }
        }
        topPlayer = {
          username: entry.username,
          avatarDataUrl,
          score: ("highScore" in entry ? entry.highScore : entry.lowScore) ?? 0,
        };
      }
    }

    return c.json({
      recentPlayers,
      weeklyPlayerCount,
      topPlayer,
    });
  } catch (error) {
    logger.error("External game-stats error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get asset slugs for a game version
// Returns just the slugs from game_assets table for the reddit app to preload
externalRoutes.get("/assets/slugs", async (c) => {
  try {
    const gameVersionId = c.req.query("gameVersionId");

    if (!gameVersionId) {
      return c.json({ error: "gameVersionId is required" }, 400);
    }

    const gameVersionIdNum = Number.parseInt(gameVersionId, 10);
    if (Number.isNaN(gameVersionIdNum)) {
      return c.json({ error: "Invalid gameVersionId" }, 400);
    }

    const assetRepository = container.resolve("assetRepository");
    const gameAssets = await assetRepository.getAssetsForGameVersion(gameVersionIdNum);

    // Extract just the slugs
    const slugs = gameAssets.map((asset) => asset.slug);

    return c.json({ slugs });
  } catch (error) {
    logger.error("External asset slugs error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get full asset data for a game version with signed S3 URLs
// Used by Reddit app to fetch assets and upload them to Reddit's CDN
externalRoutes.get("/assets", async (c) => {
  try {
    const gameVersionId = c.req.query("gameVersionId");

    if (!gameVersionId) {
      return c.json({ error: "gameVersionId is required" }, 400);
    }

    const gameVersionIdNum = Number.parseInt(gameVersionId, 10);
    if (Number.isNaN(gameVersionIdNum)) {
      return c.json({ error: "Invalid gameVersionId" }, 400);
    }

    const assetRepository = container.resolve("assetRepository");
    const s3Service = container.resolve("s3Service");
    const gameAssets = await assetRepository.getAssetsForGameVersion(gameVersionIdNum);

    // Get list of uncached asset slugs from query param
    // Only download data URLs for those (optimization - Reddit checks cache first)
    const uncachedParam = c.req.query("uncachedSlugs");
    const uncachedSlugs = uncachedParam ? new Set(uncachedParam.split(",")) : null;

    const assetsWithUrls = await Promise.all(
      gameAssets.map(async (asset) => {
        const key = extractS3Key(asset.url);
        const s3Url = await s3Service.signUrlIfS3(asset.url);

        // Only download data URL if this asset is in the uncached list
        // If uncachedSlugs is null (param not provided), download all (backwards compat)
        const needsDataUrl = uncachedSlugs === null || uncachedSlugs.has(asset.slug);
        const dataUrl = needsDataUrl ? await s3Service.downloadAsDataUrl(key) : null;

        return {
          id: asset.id,
          slug: asset.slug,
          s3Url,
          dataUrl,
          mimeType: asset.mimeType,
          updatedAt: asset.updatedAt,
        };
      }),
    );

    return c.json({ assets: assetsWithUrls });
  } catch (error) {
    logger.error("External assets error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Store an external post reference
externalRoutes.post("/external-posts", async (c) => {
  try {
    const body = await c.req.json();
    const validationResult = CREATE_EXTERNAL_POST_SCHEMA.safeParse(body);

    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0];
      return c.json(
        {
          error: firstError?.message || "Validation failed",
          issues: validationResult.error.issues,
        },
        400,
      );
    }

    const { postId, date, gameSlug, platform, subredditName } = validationResult.data;

    const externalPostRepository = container.resolve("externalPostRepository");

    const post = await externalPostRepository.create({
      postId,
      date,
      gameSlug,
      platform,
      subredditName: platform === "reddit" ? subredditName : null,
    });

    // Database returns camelCase columns (via Kysely camelCase plugin)
    return c.json({
      id: post.id,
      postId: post.postId,
      date: post.date,
      gameSlug: post.gameSlug,
      platform: post.platform,
      subredditName: post.subredditName,
      createdAt: post.createdAt,
    });
  } catch (error) {
    logger.error("External post storage error:", error);
    if (error instanceof Error) {
      // Handle unique constraint violation gracefully
      if (error.message.includes("unique") || error.message.includes("duplicate")) {
        return c.json({ error: "Post reference already exists for this date/game/platform" }, 409);
      }
      captureErrorToSentry(error, { honoContext: c });
      return c.json({ error: error.message }, 500);
    }
    captureErrorToSentry(error, { honoContext: c });
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get icon data from Iconify API (proxied for Reddit webview)
externalRoutes.get("/icons", async (c) => {
  try {
    const icon = c.req.query("icon");

    if (!icon || typeof icon !== "string") {
      return c.json({ error: "icon parameter is required (e.g., mdi:heart)" }, 400);
    }

    // Iconify API format: https://api.iconify.design/{prefix}:{name}.json
    // Parse icon identifier (format: "prefix:name" or "prefix/name")
    const [prefix, name] = icon.includes(":") ? icon.split(":") : icon.split("/");
    if (!prefix || !name) {
      return c.json(
        { error: `Invalid icon format: ${icon}. Expected format: "prefix:name" or "prefix/name"` },
        400,
      );
    }

    // Iconify API format: https://api.iconify.design/{prefix}.json?icons={iconName}
    // This fetches the icon from the collection
    const iconifyUrl = `https://api.iconify.design/${prefix}.json?icons=${encodeURIComponent(name)}`;
    logger.info(`[Icons] Fetching from Iconify: ${iconifyUrl} (parsed from: ${icon})`);

    const iconifyResponse = await fetch(iconifyUrl);

    if (!iconifyResponse.ok) {
      const errorText = await iconifyResponse.text();
      logger.error(
        `[Icons] Iconify API returned ${iconifyResponse.status} for ${icon} (tried: ${iconifyUrl}): ${errorText}`,
      );
      if (iconifyResponse.status === 404) {
        return c.json({ error: `Icon not found: ${icon}` }, 404);
      }
      return c.json(
        { error: `Failed to fetch icon from Iconify API: ${iconifyResponse.status}` },
        500,
      );
    }

    const iconData = await iconifyResponse.json();
    logger.info(`[Icons] Successfully fetched ${icon}`);
    return c.json(iconData);
  } catch (error) {
    logger.error("Icon fetch error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return c.json({ error: `Failed to fetch icon: ${errorMessage}` }, 500);
  }
});

// Proxy Iconify API requests from game iframes.
// Iconify's loader fetches /{prefix}.json?icons={names} — this endpoint mirrors
// that format and forwards to api.iconify.design, keeping connect-src pointed at
// our own domain rather than a third-party CDN.
//
// Game iframes use srcdoc + sandbox="allow-scripts" which gives them a null
// origin. The app-level CORS middleware rejects null origins, so we need to
// allow it explicitly here.
externalRoutes.use("/iconify/*", async (c, next) => {
  c.header("Access-Control-Allow-Origin", "*");
  if (c.req.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  return next();
});
externalRoutes.get("/iconify/:prefix", async (c) => {
  try {
    const rawPrefix = c.req.param("prefix");
    // Strip the .json extension that Iconify appends (e.g. "mdi.json" → "mdi")
    const prefix = rawPrefix.endsWith(".json") ? rawPrefix.slice(0, -5) : rawPrefix;
    const icons = c.req.query("icons");

    if (!prefix) {
      return c.json({ error: "prefix is required" }, 400);
    }

    const iconifyUrl = icons
      ? `https://api.iconify.design/${prefix}.json?icons=${encodeURIComponent(icons)}`
      : `https://api.iconify.design/${prefix}.json`;

    const iconifyResponse = await fetch(iconifyUrl);

    if (!iconifyResponse.ok) {
      if (iconifyResponse.status === 404) {
        return c.json({ error: `Icon collection not found: ${prefix}` }, 404);
      }
      return c.json({ error: `Iconify API error: ${iconifyResponse.status}` }, 500);
    }

    const data = await iconifyResponse.json();
    return c.json(data);
  } catch (error) {
    logger.error("Iconify proxy error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return c.json({ error: `Failed to proxy Iconify request: ${errorMessage}` }, 500);
  }
});

// Get previous days' external posts for a game
externalRoutes.get("/external-posts/previous", async (c) => {
  try {
    const queryParams = c.req.query();
    const validationResult = GET_PREVIOUS_POSTS_QUERY_SCHEMA.safeParse(queryParams);

    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0];
      return c.json(
        {
          error: firstError?.message || "Validation failed",
          issues: validationResult.error.issues,
        },
        400,
      );
    }

    const { gameSlug, currentDate, platform, subredditName, userId, limit } = validationResult.data;

    const externalPostRepository = container.resolve("externalPostRepository");
    const gameRepository = container.resolve("gameRepository");
    const database = container.resolve("database");

    // Get all previous days' posts
    const posts = await externalPostRepository.findPreviousDays(
      gameSlug,
      currentDate,
      platform,
      subredditName,
      limit * 2, // Fetch more to account for filtering
    );

    // If userId is provided, filter out dates the user has already played
    let filteredPosts = posts;
    if (userId) {
      try {
        // Get gameId from gameSlug
        const resolvedGameId = await resolveGameIdFromSlug(gameRepository, gameSlug);

        // Get all dates the user has completed matches for this game
        const playedDates = await database
          .selectFrom("matchResults as mr")
          .innerJoin("matches as m", "m.id", "mr.matchId")
          .select(sql<string>`m.game_parameters->>'targetDate'`.as("targetDate"))
          .distinct()
          .where("mr.userId", "=", userId)
          .where("mr.gameId", "=", resolvedGameId)
          .where("mr.isBot", "=", false)
          .where(sql<boolean>`m.game_parameters->>'targetDate' IS NOT NULL`)
          .execute();

        const playedDateSet = new Set(playedDates.map((r) => r.targetDate).filter(Boolean));

        // Filter out posts for dates the user has already played
        filteredPosts = posts.filter((post) => !playedDateSet.has(post.date));
      } catch (error) {
        // If game not found or other error, just return all posts
        logger.warn(`Failed to filter played dates for user ${userId}:`, error);
      }
    }

    // Limit to requested amount after filtering
    const limitedPosts = filteredPosts.slice(0, limit);

    // Database returns camelCase columns (via Kysely camelCase plugin)
    return c.json(
      limitedPosts.map((post) => ({
        id: post.id,
        postId: post.postId,
        date: post.date,
        gameSlug: post.gameSlug,
        platform: post.platform,
        subredditName: post.subredditName,
        createdAt: post.createdAt,
      })),
    );
  } catch (error) {
    logger.error("External posts fetch error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get game mapping for a subreddit
externalRoutes.get("/subreddit-mappings/:subredditName", async (c) => {
  try {
    const subredditName = c.req.param("subredditName");

    if (!subredditName) {
      return c.json({ error: "subredditName is required" }, 400);
    }

    const subredditGameMappingRepository = container.resolve("subredditGameMappingRepository");

    const mapping = await subredditGameMappingRepository.findBySubredditName(subredditName);

    if (!mapping) {
      return c.json({ error: "Mapping not found for subreddit" }, 404);
    }

    return c.json({
      gameSlug: mapping.gameSlug,
      gameId: mapping.gameId,
      postName: mapping.postName,
      playStyle: mapping.playStyle,
      metadata: mapping.metadata,
    });
  } catch (error) {
    logger.error("Subreddit mapping fetch error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get recommended games for Reddit cross-promotion
// Returns games with their latest Reddit post info for building links
externalRoutes.get("/games/recommended", async (c) => {
  try {
    const slugsParam = c.req.query("slugs");

    if (!slugsParam || typeof slugsParam !== "string") {
      return c.json({ error: "slugs query parameter is required" }, 400);
    }

    const slugs = slugsParam.split(",").filter((s) => s.trim().length > 0);
    if (slugs.length === 0) {
      return c.json({ games: [] });
    }

    const gameRepository = container.resolve("gameRepository");
    const games = await gameRepository.findRedditRecommended(slugs);

    return c.json({ games });
  } catch (error) {
    logger.error("External recommended games error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get game mapping by API key (for per-game API keys)
externalRoutes.get("/game-by-api-key", async (c) => {
  try {
    const apiKey =
      c.req.header("X-API-Key") || c.req.header("Authorization")?.replace("Bearer ", "");

    if (!apiKey || !apiKey.startsWith("fd_")) {
      return c.json({ error: "Per-game API key required" }, 400);
    }

    const apiKeyHash = hashApiKey(apiKey);
    const subredditGameMappingRepository = container.resolve("subredditGameMappingRepository");

    const mapping = await subredditGameMappingRepository.findByApiKeyHash(apiKeyHash);

    if (!mapping) {
      return c.json({ error: "No game mapping found for this API key" }, 404);
    }

    return c.json({
      gameSlug: mapping.gameSlug,
      gameId: mapping.gameId,
      postName: mapping.postName,
      subredditName: mapping.subredditName,
      status: mapping.status,
    });
  } catch (error) {
    logger.error("Game by API key fetch error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});

// Get current action progress for a match (for polling by clients without SSE)
// Returns null if no action is in progress
externalRoutes.get("/matches/:matchId/progress", async (c) => {
  try {
    const matchIdParam = c.req.param("matchId");
    const matchId = Number.parseInt(matchIdParam, 10);

    if (Number.isNaN(matchId)) {
      return c.json({ error: "Invalid matchId" }, 400);
    }

    const matchEventBroadcaster = container.resolve("matchEventBroadcaster");
    const progress = await matchEventBroadcaster.getMatchProgress(matchId);

    // Return progress or null (no error if no progress - just means action completed)
    return c.json({ progress });
  } catch (error) {
    logger.error("External match progress error:", error);
    captureErrorToSentry(error, { honoContext: c });
    if (error instanceof Error) {
      return c.json({ error: error.message }, 500);
    }
    return c.json({ error: "Internal server error" }, 500);
  }
});
