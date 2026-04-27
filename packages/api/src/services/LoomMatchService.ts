import {
  type AssetRepository,
  type ConversationRepository,
  type GameRepository,
  type GameVersionRepository,
  type LobbyPlayerRepository,
  type LobbyRepository,
  type MatchRepository,
  UNTITLED_GAME_TITLE,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import { isExampleGame, LoomCompiler } from "@fifth-door/loom/compiler";
import { formatServiceError } from "@fifth-door/loom/services";
import type { Simulator } from "@fifth-door/simulation";
import {
  generateBotUsername,
  generateGameSlug,
  generateRandomUsername,
  getDailyGameTargetDate,
  type S3Service,
} from "@fifth-door/utils";
import { ORPCError } from "@orpc/server";
import type { Redis } from "ioredis";
import { throwUserFacingError } from "../errors";
import type { BotTrigger } from "./BotTrigger";
import { resolveLoomAssets } from "./LoomAssetResolver";

// Re-export for consumers that import from here
export { UNTITLED_GAME_TITLE } from "@fifth-door/db/repositories";

export function getDefaultPlayerCount(game: { minPlayers: number; maxPlayers: number }): number {
  return game.minPlayers;
}

type PlayerType = "human" | "bot" | "local";

interface MatchPlayer {
  slot: number;
  username: string;
  playerType: PlayerType;
}

interface CreateMatchResult {
  matchId: number;
  gameId: number;
  gameVersionId: number;
  lobbyId: number;
  players: MatchPlayer[];
  assetMap: Record<string, string>;
}

/** Minimal game shape required to start a match. */
interface GameForMatch {
  id: number;
  title: string;
  slug: string;
  publishedGameVersionId: number | null;
  manifest: { playStyle?: string | null; [key: string]: unknown };
}

interface MatchEventBroadcaster {
  broadcastLobbyEvent: (
    lobbyId: number,
    event: { type: string; data: Record<string, unknown> },
  ) => Promise<void>;
}

interface CreateMatchDeps {
  gameVersionRepository: GameVersionRepository;
  lobbyRepository: LobbyRepository;
  lobbyPlayerRepository: LobbyPlayerRepository;
  matchRepository: MatchRepository;
  assetRepository: AssetRepository;
  simulator: Simulator;
  s3Service: S3Service;
  redis: Redis;
  botTrigger?: BotTrigger;
  matchEventBroadcaster?: MatchEventBroadcaster;
}

interface CreateMatchParams {
  game: GameForMatch;
  /**
   * "published" — use the game's published version (public play).
   * "active"    — use the current draft version (studio preview).
   * { versionId, files } — use a pre-resolved version.
   */
  versionSource:
    | "published"
    | "active"
    | { versionId: number; files: Record<string, string> | null };
  userId: string;
  username?: string | null;
  playerCount: number;
  lobbyNamePrefix?: string;
  /** Override date for daily games (YYYY-MM-DD). Defaults to today (Eastern). */
  targetDate?: string;
  /** Content key for deterministic content selection */
  contentKey?: string;
  isStudio?: boolean;
}

interface StartFromExistingLobbyParams {
  lobbyId: number;
  lobbyTitle: string;
  lobbyPlayerCount: number;
  game: GameForMatch;
  gameParameters?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Version resolution
// ---------------------------------------------------------------------------

async function resolveVersion(
  game: GameForMatch,
  versionSource:
    | "published"
    | "active"
    | { versionId: number; files: Record<string, string> | null },
  gameVersionRepository: GameVersionRepository,
): Promise<{ id: number; files: Record<string, string> | null }> {
  if (typeof versionSource === "object") {
    return { id: versionSource.versionId, files: versionSource.files };
  }

  if (versionSource === "published") {
    if (!game.publishedGameVersionId) {
      throwUserFacingError("GAME_NOT_PUBLISHED");
    }
    const version = await gameVersionRepository.findPublishedVersion(game.publishedGameVersionId);
    if (!version) throw new ORPCError("NOT_FOUND", { message: "Published game version not found" });
    return { id: version.id, files: (version.files as Record<string, string> | null) ?? null };
  }

  const version = await gameVersionRepository.findLatestActiveByGameId(game.id);
  if (!version) {
    throw new ORPCError("NOT_FOUND", {
      message: "Game is not playable yet. Finish building before starting a match.",
    });
  }
  return { id: version.id, files: (version.files as Record<string, string> | null) ?? null };
}

// ---------------------------------------------------------------------------
// Bot trigger via start events
// ---------------------------------------------------------------------------

async function triggerBotsFromStartEvents(
  matchId: number,
  startEvents: Array<{ type: string; data: unknown }> | undefined,
  botTrigger: BotTrigger | undefined,
) {
  if (!botTrigger || !startEvents?.length) return;
  const hasPlayerTurnStart = startEvents.some((e) => e.type === "player_turn_start");
  if (hasPlayerTurnStart) {
    await botTrigger.triggerBotTurn(matchId);
  }
}

// ---------------------------------------------------------------------------
// Asset resolution
// ---------------------------------------------------------------------------

async function resolveAssets(
  deps: Pick<CreateMatchDeps, "assetRepository" | "s3Service" | "redis">,
  gameVersionId: number,
  gameVersionFiles: Record<string, string> | null,
  gameId: number,
) {
  let assetSets: string[] = [];
  if (gameVersionFiles && Object.keys(gameVersionFiles).length > 0) {
    try {
      const compiler = new LoomCompiler();
      const compileResult = await compiler.compile({ files: gameVersionFiles });
      assetSets = compileResult.game.manifest.assets?.sets ?? [];
    } catch (error) {
      logger.warn("Failed to extract manifest from game files", { gameId, error });
    }
  }
  const customAssets = await deps.assetRepository.getAssetsForGameVersion(gameVersionId);
  console.log(
    `[resolveAssets] gameVersionId=${gameVersionId} gameId=${gameId} assetSets=${JSON.stringify(assetSets)} customAssets=${JSON.stringify(customAssets.map((a) => ({ slug: a.slug, url: a.url })))}`,
  );
  return resolveLoomAssets(
    { s3Service: deps.s3Service, redis: deps.redis },
    assetSets,
    customAssets.map((a) => ({ slug: a.slug, url: a.url })),
  );
}

// ---------------------------------------------------------------------------
// Core match start (shared between new-lobby and existing-lobby flows)
// ---------------------------------------------------------------------------

async function runMatch(
  deps: CreateMatchDeps,
  {
    gameVersionId,
    gameVersionFiles,
    lobbyId,
    playerCount,
    gameParameters,
    isStudio,
    gameId,
    gameTitle,
  }: {
    gameVersionId: number;
    gameVersionFiles: Record<string, string> | null;
    lobbyId: number;
    playerCount: number;
    gameParameters?: Record<string, unknown>;
    isStudio?: boolean;
    gameId: number;
    gameTitle: string;
  },
) {
  const match = await deps.matchRepository.create({ gameVersionId, playerCount, isStudio });
  await deps.lobbyRepository.setMatchId(lobbyId, match.id);

  const startResult = await deps.simulator.startGame({
    matchId: match.id,
    playerCount,
    gameParameters,
  });

  if (!startResult.success) {
    if (startResult.error === "game_not_ready") {
      throw new ORPCError("NOT_FOUND", { message: startResult.message });
    }
    if (startResult.serviceError) {
      throw new ORPCError("BAD_REQUEST", {
        message: formatServiceError(startResult.serviceError),
        data: { isUserFacing: true, serviceError: startResult.serviceError },
      });
    }
    throw new Error(startResult.message || "Failed to start game");
  }

  await deps.matchRepository.updateStatus(match.id, "active", startResult.gameState);
  await deps.lobbyRepository.updateStatus(lobbyId, "ready");

  await deps.matchEventBroadcaster?.broadcastLobbyEvent(lobbyId, {
    type: "match_started",
    data: { matchId: match.id, playerCount, gameTitle },
  });

  await triggerBotsFromStartEvents(match.id, startResult.events, deps.botTrigger);

  const assetMap = await resolveAssets(deps, gameVersionId, gameVersionFiles, gameId);

  logger.info("Match started", { gameId, matchId: match.id, playerCount });

  return { matchId: match.id, assetMap };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Creates a new lobby with the creator + bots, then starts a match.
 * Used for all single-player-initiated match starts (web, external API, auth launch).
 */
export async function createMatchWithLobby(
  deps: CreateMatchDeps,
  params: CreateMatchParams,
): Promise<CreateMatchResult> {
  const {
    game,
    versionSource,
    userId,
    username,
    playerCount,
    lobbyNamePrefix = "Test",
    targetDate,
    contentKey,
    isStudio,
  } = params;

  const { id: gameVersionId, files: gameVersionFiles } = await resolveVersion(
    game,
    versionSource,
    deps.gameVersionRepository,
  );

  const lobby = await deps.lobbyRepository.create({
    gameId: game.id,
    creatorUserId: userId,
    name: `${lobbyNamePrefix} - ${game.title}`,
    minPlayers: playerCount,
    maxPlayers: playerCount,
  });

  await deps.lobbyPlayerRepository.addPlayer({
    lobbyId: lobby.id,
    userId,
    playerSlot: 1,
    playerType: "human",
  });

  for (let i = 1; i < playerCount; i++) {
    await deps.lobbyPlayerRepository.addPlayer({
      lobbyId: lobby.id,
      userId: null,
      playerSlot: i + 1,
      playerType: "bot",
      botUsername: generateBotUsername(),
    });
  }

  let gameParameters: Record<string, unknown> | undefined;
  if (game.manifest.playStyle === "daily") {
    gameParameters = { targetDate: targetDate || getDailyGameTargetDate() };
  }
  if (contentKey) {
    gameParameters = { ...gameParameters, contentKey };
  }

  const { matchId, assetMap } = await runMatch(deps, {
    gameVersionId,
    gameVersionFiles,
    lobbyId: lobby.id,
    playerCount,
    gameParameters,
    isStudio,
    gameId: game.id,
    gameTitle: game.title,
  });

  const lobbyPlayers = await deps.lobbyPlayerRepository.getPlayersByLobby(lobby.id);
  const players = lobbyPlayers.map((p) => ({
    slot: p.playerSlot,
    username: p.userId
      ? username || generateRandomUsername()
      : p.botUsername || generateBotUsername(),
    playerType: p.playerType as PlayerType,
  }));

  return { matchId, gameId: game.id, gameVersionId, lobbyId: lobby.id, players, assetMap };
}

/**
 * Starts a match from an already-populated lobby (players have joined and are ready).
 * Used for multiplayer lobby flows where real players have manually joined.
 */
export async function startMatchFromExistingLobby(
  deps: CreateMatchDeps,
  params: StartFromExistingLobbyParams,
): Promise<{ matchId: number }> {
  const { lobbyId, lobbyTitle, lobbyPlayerCount, game, gameParameters } = params;

  // Use published version if available; fall back to active for unpublished games
  // so multiplayer playtesting still works before a game is first published.
  const versionSource = game.publishedGameVersionId ? "published" : "active";
  const { id: gameVersionId, files: gameVersionFiles } = await resolveVersion(
    game,
    versionSource,
    deps.gameVersionRepository,
  );

  const { matchId } = await runMatch(deps, {
    gameVersionId,
    gameVersionFiles,
    lobbyId,
    playerCount: lobbyPlayerCount,
    gameParameters,
    isStudio: false,
    gameId: game.id,
    gameTitle: lobbyTitle,
  });

  return { matchId };
}

// ---------------------------------------------------------------------------
// Helpers used by other parts of the system
// ---------------------------------------------------------------------------

type ActiveGameVersion = NonNullable<
  Awaited<ReturnType<GameVersionRepository["findLatestActiveByGameId"]>>
>;

interface PlayableVersionLookupDeps {
  gameVersionRepository: GameVersionRepository;
}

interface PlayableVersionLookupGame {
  id: number;
  slug: string;
}

/**
 * Returns the latest playable Loom version. Prefers the active version, but
 * falls back to the most recent completed version (has bundles) if the active
 * version is mid-build.
 */
export async function getPlayableLoomVersion(
  deps: PlayableVersionLookupDeps,
  game: PlayableVersionLookupGame,
): Promise<ActiveGameVersion | null> {
  const version = await deps.gameVersionRepository.findLatestActiveByGameId(game.id);
  if (!version) return null;
  if (version.engine !== "loom") return null;

  const files = version.files as Record<string, string> | null;
  if (files?.["dist/server/index.js"]) {
    return version;
  }

  if (await isExampleGame(game.slug)) return version;

  // Active version isn't playable (mid-build). Fall back to the most recent
  // completed version — the one this draft was forked from.
  if (version.forkedFromVersion != null) {
    const parent = await deps.gameVersionRepository.findByGameIdAndVersion(
      game.id,
      version.forkedFromVersion,
    );
    if (parent) {
      const parentFiles = parent.files as Record<string, string> | null;
      if (parentFiles?.["dist/server/index.js"]) {
        return parent;
      }
    }
  }

  return null;
}

interface CreateGameDeps {
  gameRepository: GameRepository;
  gameVersionRepository: GameVersionRepository;
  conversationRepository: ConversationRepository;
}

interface CreateGameParams {
  sessionId: number;
  userId: string;
}

interface CreateGameResult {
  gameId: number;
  slug: string;
}

/**
 * Creates a game record for a new agent session.
 */
export async function createGame(
  deps: CreateGameDeps,
  params: CreateGameParams,
): Promise<CreateGameResult> {
  const { sessionId, userId } = params;

  const slug = generateGameSlug();
  const game = await deps.gameRepository.create({
    slug,
    title: UNTITLED_GAME_TITLE,
    rulebook: "",
    manifest: { minPlayers: 2, maxPlayers: 4, name: UNTITLED_GAME_TITLE },
    ownerUserId: userId,
  });

  await deps.gameVersionRepository.createNextVersion(game.id, { engine: "loom", files: {} });
  await deps.conversationRepository.linkToGame(sessionId, game.id);

  logger.info("Game created", { gameId: game.id, slug });
  return { gameId: game.id, slug };
}
