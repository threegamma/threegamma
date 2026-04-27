import { createHash } from "node:crypto";
import type { KyselyDatabase } from "@fifth-door/db";
import type {
  GameRepository,
  GameTagRepository,
  LobbyPlayerRepository,
  MatchRepository,
  MatchResultsRepository,
  UserAchievementRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import { getElapsedSeconds } from "@fifth-door/loom";
import type { LeaderboardMode } from "@fifth-door/schemas";
import { MATCH_OUTCOME_SCHEMA, validateOutcomeForMode } from "@fifth-door/schemas";
import type { MatchEventBroadcaster } from "@fifth-door/simulation";
import { captureGameCompletedEvent, Platform } from "@fifth-door/utils";
import { evaluateAchievements } from "./achievements";

/**
 * Recursively sort object keys for consistent JSON stringification.
 */
function sortObjectKeys(obj: unknown): unknown {
  if (obj === null || typeof obj !== "object") {
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
  }
  return sorted;
}

/**
 * Compute a hash of all player-visible match data (game state + available actions).
 * Actions are included because they can change independently of clientState
 * (e.g. state-driven action sets where getActions checks server state not exposed to the client).
 */
export function computeStateHash(playerData: {
  gameState: Record<string, unknown> | null;
  actions?: unknown[];
}): string {
  if (!playerData.gameState) return "";
  const sorted = sortObjectKeys(playerData.gameState);
  const str = playerData.actions?.length
    ? JSON.stringify(sorted) + JSON.stringify(playerData.actions)
    : JSON.stringify(sorted);
  return createHash("md5").update(str).digest("base64");
}

/**
 * Extract timer elapsed from game state (Loom games).
 * Only extracts if timerStartedAt exists (indicating a Timer component in the game).
 * Uses the exact same calculation as the Timer component: getElapsedSeconds(timerStartedAt).
 */
function extractTimerElapsed(gameState: Record<string, unknown> | null): number | null {
  if (!gameState) return null;

  // The actual game state is nested under gameState.gameState
  const actualGameState = (gameState.gameState as Record<string, unknown> | undefined) ?? gameState;

  if (typeof actualGameState.timerStartedAt === "number") {
    return getElapsedSeconds(actualGameState.timerStartedAt);
  }

  return null;
}

interface NextBotPlayerResult {
  nextPlayerIsBot: boolean;
  nextPlayerId: number | null;
}

interface SimulatorForBotCheck {
  getBotActions(params: {
    matchId: number;
    playerSlot: number;
  }): Promise<{ actions: Array<{ name: string }> }>;
}

/**
 * Check if any bot has available actions.
 * This is used by external routes to tell the Reddit client when to chain bot calls.
 */
export async function getNextBotPlayer(
  matchId: number,
  lobbyId: number,
  lobbyPlayerRepository: LobbyPlayerRepository,
  simulator: SimulatorForBotCheck,
): Promise<NextBotPlayerResult> {
  const botSlots = await lobbyPlayerRepository.getBotSlots(lobbyId);

  for (const botPlayerId of botSlots) {
    const { actions } = await simulator.getBotActions({ matchId, playerSlot: botPlayerId });
    if (actions.length > 0) {
      return { nextPlayerIsBot: true, nextPlayerId: botPlayerId };
    }
  }

  return { nextPlayerIsBot: false, nextPlayerId: null };
}

interface MatchCompleteEventData {
  results?: Array<{ outcome: string; playerId: number }>;
  winner?: number;
  winnerIds?: number[];
}

interface ProcessMatchCompleteEventParams {
  event: { type: string; data?: unknown };
  matchId: number;
  gameState: Record<string, unknown> | null | undefined;
  params?: Record<string, unknown>;
  matchRepository: MatchRepository;
  gameRepository: GameRepository;
  matchResultsRepository: MatchResultsRepository;
  matchEventBroadcaster: MatchEventBroadcaster;
  lobbyPlayerRepository: LobbyPlayerRepository;
  userAchievementRepository: UserAchievementRepository;
  gameTagRepository: GameTagRepository;
  database: KyselyDatabase;
}

/**
 * Process a match_complete event by:
 * 1. Extracting winner IDs from results or game state
 * 2. Creating match result records if structured outcome data is provided
 * 3. Updating match status to completed
 * 4. Broadcasting match_complete event to SSE clients
 *
 * This is used by both the oRPC match router and external routes.
 */
export async function processMatchCompleteEvent({
  event,
  matchId,
  gameState,
  params,
  matchRepository,
  gameRepository,
  matchResultsRepository,
  matchEventBroadcaster,
  lobbyPlayerRepository,
  userAchievementRepository,
  gameTagRepository,
  database,
}: ProcessMatchCompleteEventParams): Promise<void> {
  // Extract winners from results (new API) or game state (legacy)
  let winnerIds: number[] = [];
  const eventData =
    event.data && typeof event.data === "object"
      ? (event.data as MatchCompleteEventData)
      : undefined;

  if (eventData) {
    // New API: extract all winners from results array
    if (eventData.results && Array.isArray(eventData.results)) {
      winnerIds = eventData.results.filter((r) => r.outcome === "win").map((r) => r.playerId);
    }
    // CanvasOrchestrator format: { winner: number }
    else if (typeof eventData.winner === "number") {
      winnerIds = [eventData.winner];
    }
    // ForgeOrchestrator format: { winnerIds: number[] }
    else if (Array.isArray(eventData.winnerIds)) {
      winnerIds = eventData.winnerIds;
    }
  }

  // Legacy: old games that set GAME_STATE.winner (fallback if event data doesn't have winner info)
  if (winnerIds.length === 0 && gameState && typeof gameState.winner === "number") {
    winnerIds = [gameState.winner];
  }

  logger.info(`🏆 Extracted winner IDs:`, { matchId, winnerIds, eventData: event.data });

  // Check if game provided structured match outcome results
  if (event.data && typeof event.data === "object") {
    const eventData = event.data as { results?: unknown[] };

    if (eventData.results && Array.isArray(eventData.results)) {
      try {
        const outcome = MATCH_OUTCOME_SCHEMA.parse(event.data);

        // Get match with lobby data (includes gameId and players)
        const matchWithLobby = await matchRepository.findByIdWithLobby(matchId);

        if (matchWithLobby?.lobby) {
          const gameId = matchWithLobby.lobby.game.gameId;

          // Get game to check leaderboard mode
          const game = await gameRepository.findById(gameId);

          // Skip persisting match results for studio matches played by non-owners
          // (e.g. admins testing other users' games) so they stay off leaderboards.
          const isGhostPlay =
            matchWithLobby.isStudio &&
            game?.ownerUserId &&
            matchWithLobby.lobby.creatorUserId !== game.ownerUserId;

          // Validate outcome data matches declared leaderboard mode
          const leaderboardMode = game?.manifest.leaderboardMode;
          if (leaderboardMode) {
            validateOutcomeForMode(outcome, leaderboardMode as LeaderboardMode);
          }

          if (!isGhostPlay) {
            // Extract timer elapsed from game state (Loom games) or params (Forge/Canvas games)
            const gameTimerAccumulated =
              extractTimerElapsed(gameState ?? null) ??
              (params?.elapsedTime as number | undefined) ??
              null;

            // Create match_results for each player
            for (const playerResult of outcome.results) {
              const lobbyPlayer = matchWithLobby.lobby.players.find(
                (p) => p.playerSlot === playerResult.playerId,
              );

              await matchResultsRepository.create({
                matchId,
                gameId,
                userId: lobbyPlayer?.userId || null,
                playerSlot: playerResult.playerId,
                isBot: lobbyPlayer?.playerType === "bot",
                outcome: playerResult.outcome,
                score: playerResult.score ?? null,
                placement: playerResult.placement ?? null,
                metadata: playerResult.metadata ?? null,
                gameTimerAccumulated,
              });
            }
            logger.info(
              `✅ Created ${outcome.results.length} match result records for match ${matchId}`,
            );
          } else {
            logger.info(`👻 Skipping match results for ghost studio play`, {
              matchId,
              creatorUserId: matchWithLobby.lobby.creatorUserId,
            });
          }
        }
      } catch (parseError) {
        logger.error("❌ Failed to parse match outcome data:", parseError);
      }
    }
  }

  // Always update match status to completed
  await matchRepository.updateStatus(matchId, "completed", gameState ?? null);

  // Get match with lobby data for analytics tracking
  const matchWithLobby = await matchRepository.findByIdWithLobby(matchId);

  // Track game completed event (only for web platform matches with a lobby)
  if (matchWithLobby?.lobby) {
    const gameId = matchWithLobby.lobby.game.gameId;
    const game = await gameRepository.findById(gameId);
    const creatorUserId = matchWithLobby.lobby.creatorUserId;

    // Determine if creator won (check if creator's player slot is in winnerIds)
    const creatorPlayer = matchWithLobby.lobby.players.find((p) => p.userId === creatorUserId);
    const won = creatorPlayer ? winnerIds.includes(creatorPlayer.playerSlot) : false;

    // Track for the creator (who started the match)
    if (creatorUserId && game?.slug) {
      captureGameCompletedEvent({
        distinctId: creatorUserId.toString(),
        matchId,
        gameSlug: game.slug,
        won,
        platform: Platform.WEB,
      });
    }
  }

  // Broadcast match_complete event to SSE clients
  // Include results array so clients can show the victory screen with full player result data
  // If results aren't in event data, fetch them from database (they should have been created above)
  let resultsToBroadcast = eventData?.results;
  if (
    !resultsToBroadcast ||
    !Array.isArray(resultsToBroadcast) ||
    resultsToBroadcast.length === 0
  ) {
    const dbResults = await matchResultsRepository.findByMatchId(matchId);
    if (dbResults.length > 0) {
      resultsToBroadcast = dbResults.map((r) => ({
        playerId: r.playerSlot,
        outcome: r.outcome,
        score: r.score != null ? Number(r.score) : undefined,
        placement: r.placement ?? undefined,
      }));
    }
  }

  logger.info(`📢 Broadcasting match_complete event:`, { matchId, winnerIds });
  await matchEventBroadcaster.broadcastMatchEvent(matchId, {
    type: "match_complete",
    data: { winnerIds, results: resultsToBroadcast },
  });
  logger.info(`✅ Successfully broadcasted match_complete event for match ${matchId}`);

  // Evaluate achievements for each human player (fire-and-forget); skip studio matches
  const dbResults = matchWithLobby?.isStudio
    ? []
    : await matchResultsRepository.findByMatchId(matchId);
  for (const result of dbResults) {
    if (result.isBot || !result.userId) continue;
    evaluateAchievements({
      userId: result.userId,
      matchId,
      gameId: result.gameId,
      outcome: result.outcome,
      score: result.score != null ? Number(result.score) : null,
      gameTimerAccumulated:
        result.gameTimerAccumulated != null ? Number(result.gameTimerAccumulated) : null,
      database,
      userAchievementRepository,
      gameTagRepository,
    }).catch((err) => {
      logger.error("Achievement evaluation failed", { err, userId: result.userId, matchId });
    });
  }

  // Clean up lobby_players so completed matches don't appear in active matches list
  if (matchWithLobby?.lobby) {
    const removedCount = await lobbyPlayerRepository.removeAllPlayers(matchWithLobby.lobby.id);
    logger.info(`🧹 Removed ${removedCount} players from lobby ${matchWithLobby.lobby.id}`);
  }
}
