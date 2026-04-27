import type { GameVersions, KyselyDatabase } from "@fifth-door/db";
import type {
  GameSnapshotRepository,
  GameVersionRepository,
  LobbyPlayerRepository,
  LoomEmbeddingCallRepository,
  LoomGameContentRepository,
  LoomLlmCallRepository,
  MatchLogRepository,
  MatchRepository,
  SnapshotData,
  VotingRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type {
  AvailableAction,
  Effect,
  Game,
  GameAction,
  GameState,
  LLMManifest,
  ServiceContext,
} from "@fifth-door/loom";
import type { GameSource } from "@fifth-door/loom/compiler";
import { LoomGameResolver } from "@fifth-door/loom/compiler";
import {
  ContentServiceImpl,
  createDailyContentFallback,
  createDateService,
  createDateServiceWithOverride,
  createEffectService,
  createImageService,
  createNoopEffectService,
  createRandomService,
  createTopicService,
  createWordService,
  EmbeddingServiceImpl,
  LLMServiceImpl,
  noopEvents,
  noopPlayerContent,
  noopVoting,
} from "@fifth-door/loom/services";
import { DenoPoolManager, type FatalErrorCallback } from "@fifth-door/loom/worker/DenoPoolManager";
import { generateBotUsername, generateRandomUsername } from "@fifth-door/utils";
import * as Sentry from "@sentry/node";
import type { Selectable } from "kysely";
import { GameNotReadyError } from "./errors";
import type {
  GameOrchestratorInterface,
  OrchestrationResult,
  PlayerMatchData,
  RevertToSnapshotParams,
  SimulatorExecuteActionParams,
  SimulatorGetAvailableActionsParams,
  SimulatorStartGameParams,
} from "./GameOrchestratorInterface";
import { LoomOrchestrator } from "./LoomOrchestrator";
import type { MatchEventBroadcaster } from "./MatchEventBroadcaster";

export class Simulator {
  private loomGameResolver = new LoomGameResolver();
  private denoPool: DenoPoolManager;

  constructor(
    private matchRepository: MatchRepository,
    private gameVersionRepository: GameVersionRepository,
    private gameSnapshotRepository: GameSnapshotRepository,
    private matchEventBroadcaster: MatchEventBroadcaster,
    private database: KyselyDatabase,
    private lobbyPlayerRepository: LobbyPlayerRepository,
    private loomGameContentRepository: LoomGameContentRepository,
    private loomLlmCallRepository: LoomLlmCallRepository,
    private loomEmbeddingCallRepository: LoomEmbeddingCallRepository,
    private matchLogRepository?: MatchLogRepository,
    private votingRepository?: VotingRepository,
  ) {
    this.denoPool = new DenoPoolManager();
  }

  async initialize(onFatalError: FatalErrorCallback): Promise<void> {
    logger.debug("Initializing Simulator - connecting to Deno sidecar");
    this.denoPool.setFatalErrorCallback(onFatalError);
    await this.denoPool.start();
    this.denoPool.startHealthMonitor();
    logger.debug("Simulator initialized - Deno sidecar connected");
  }

  private async getMatchData(matchId: number) {
    const matchResult = await this.matchRepository.findByIdRaw(matchId);
    if (!matchResult) {
      throw new Error(`Match ${matchId} not found`);
    }

    const gameVersion = await this.gameVersionRepository.findById(matchResult.gameVersionId);
    if (!gameVersion) {
      throw new Error(`Game version ${matchResult.gameVersionId} not found`);
    }

    return {
      match: matchResult as typeof matchResult & { gameParameters: unknown },
      gameVersion,
    };
  }

  private async getMatchPlayerData(
    matchId: number,
  ): Promise<{ playerNames: Record<number, string>; slotToUserId: Record<number, string> }> {
    const playerNames: Record<number, string> = {};
    const slotToUserId: Record<number, string> = {};
    const lobby = await this.database
      .selectFrom("lobbies")
      .where("lobbies.matchId", "=", matchId)
      .selectAll()
      .executeTakeFirst();

    if (lobby) {
      const lobbyPlayers = await this.lobbyPlayerRepository.getPlayersByLobby(lobby.id);

      for (const lobbyPlayer of lobbyPlayers) {
        playerNames[lobbyPlayer.playerSlot] =
          lobbyPlayer.playerType === "bot"
            ? lobbyPlayer.botUsername || generateBotUsername()
            : lobbyPlayer.username || generateRandomUsername();

        if (lobbyPlayer.userId) {
          slotToUserId[lobbyPlayer.playerSlot] = lobbyPlayer.userId;
        }
      }
    }

    return { playerNames, slotToUserId };
  }

  private async createOrchestrator(
    gameVersion: Selectable<GameVersions>,
    matchId: number,
    options?: { targetDate?: string; slotToUserId?: Record<number, string> },
  ): Promise<GameOrchestratorInterface> {
    return Sentry.startSpan(
      { name: "simulator.createOrchestrator", attributes: { engine: gameVersion.engine } },
      async () => {
        const game = await this.database
          .selectFrom("games")
          .select("slug")
          .where("id", "=", gameVersion.gameId)
          .executeTakeFirst();

        return this.createLoomOrchestrator(
          gameVersion,
          matchId,
          game?.slug,
          options?.targetDate,
          options?.slotToUserId,
        );
      },
    );
  }

  private async createLoomOrchestrator(
    gameVersion: Selectable<GameVersions>,
    matchId: number,
    gameSlug?: string,
    targetDate?: string,
    slotToUserId?: Record<number, string>,
  ): Promise<GameOrchestratorInterface> {
    const source = await this.getLoomGameSource(gameVersion, gameSlug);
    const result = await this.loomGameResolver.resolve(source);

    const isSeededExample = source.type === "example";
    const services = this.createLoomServices(
      gameVersion.gameId,
      matchId,
      result.game,
      isSeededExample ? gameSlug : undefined,
      targetDate,
    );

    const sourcePath = result.sourcePath;
    if (!sourcePath) {
      throw new Error(
        `No source path available for game ${gameSlug || gameVersion.gameId}. ` +
          `Worker sandboxing requires source files or package paths.`,
      );
    }

    return new LoomOrchestrator(
      result.game,
      services,
      this.denoPool,
      sourcePath,
      this.gameSnapshotRepository,
      this.matchRepository,
      this.matchEventBroadcaster,
      this.matchLogRepository,
      targetDate,
      this.loomGameContentRepository,
      gameVersion.gameId,
      slotToUserId,
      this.votingRepository,
      matchId,
    );
  }

  private async getLoomGameSource(
    gameVersion: Selectable<GameVersions>,
    gameSlug?: string,
  ): Promise<GameSource> {
    if (gameSlug && (await this.loomGameResolver.isExample(gameSlug))) {
      return { type: "example", slug: gameSlug };
    }

    const files = gameVersion.files as Record<string, string> | null;
    if (files && Object.keys(files).length > 0) {
      return { type: "files", files };
    }

    throw new GameNotReadyError(gameSlug || String(gameVersion.gameId));
  }

  private createLoomServices<TState extends GameState>(
    gameId: number,
    matchId: number,
    game: Game<TState, GameAction>,
    gameSlug?: string,
    targetDate?: string,
  ): ServiceContext<TState> {
    const dailyFallback = gameSlug ? createDailyContentFallback(gameSlug) : undefined;

    const content = new ContentServiceImpl({
      repository: this.loomGameContentRepository,
      gameId,
      dailyFallback,
    });

    const date = targetDate ? createDateServiceWithOverride(targetDate) : createDateService();
    const random = createRandomService();
    const llmManifest: LLMManifest = game.manifest.llm || { calls: {} };
    const llm = new LLMServiceImpl(llmManifest, matchId, gameId, (entry) => {
      this.loomLlmCallRepository.create(entry).catch((err) => {
        logger.error("Failed to persist LLM call log", { err, matchId, gameId });
      });
    });

    const embeddings = new EmbeddingServiceImpl(matchId, gameId, (entry) => {
      this.loomEmbeddingCallRepository.create(entry).catch((err) => {
        logger.error("Failed to persist embedding call log", { err, matchId, gameId });
      });
    });

    const effects = game.runtime.effects
      ? createEffectService(game.runtime.effects as Record<string, Effect<TState>>)
      : createNoopEffectService<TState>();

    const events = noopEvents;

    return {
      content,
      playerContent: noopPlayerContent,
      date,
      llm,
      embeddings,
      effects,
      events,
      random: random,
      words: createWordService(random),
      topics: createTopicService(random),
      images: createImageService(),
      voting: noopVoting,
    };
  }

  async startGame({
    matchId,
    playerCount,
    gameParameters,
  }: SimulatorStartGameParams): Promise<OrchestrationResult> {
    let orchestrator: GameOrchestratorInterface | null = null;
    try {
      logger.info("[Simulator] Starting game", {
        matchId,
        playerCount,
        gameParameters,
      });

      const { gameVersion } = await this.getMatchData(matchId);

      const targetDate = gameParameters?.targetDate as string | undefined;

      if (gameParameters) {
        logger.info("[Simulator] Storing game parameters on match", { matchId, gameParameters });
        await this.matchRepository.updateGameParameters(matchId, gameParameters);
      }

      const { playerNames, slotToUserId } = await this.getMatchPlayerData(matchId);
      orchestrator = await this.createOrchestrator(gameVersion, matchId, {
        targetDate,
        slotToUserId,
      });

      const result = await orchestrator.startGame({
        playerCount,
        matchId,
        gameParameters,
        playerNames,
      });

      if (!result.success) {
        logger.error("[Simulator] Game start failed", {
          matchId,
          message: result.message,
        });
      }

      return result;
    } catch (error) {
      logger.error("[Simulator] Error in startGame", {
        matchId,
        error,
        gameParameters,
      });

      if (error instanceof GameNotReadyError) {
        return {
          success: false,
          message: error.message,
          error: "game_not_ready",
        };
      }

      return {
        success: false,
        message: `Failed to start game: ${error instanceof Error ? error.message : String(error)}`,
      };
    } finally {
      if (orchestrator) {
        await orchestrator.destroy();
      }
    }
  }

  async getPlayerMatchData({
    matchId,
    playerSlot,
  }: {
    matchId: number;
    playerSlot: number;
  }): Promise<PlayerMatchData> {
    return Sentry.startSpan(
      { name: "simulator.getPlayerMatchData", attributes: { matchId, playerSlot } },
      async () => {
        const { match, gameVersion } = await this.getMatchData(matchId);

        if (!match.gameState) {
          return { gameState: null, layout: null, actions: [] };
        }

        const { playerNames, slotToUserId } = await this.getMatchPlayerData(matchId);
        const targetDate = (match.gameParameters as { targetDate?: string } | null)?.targetDate;

        const orchestrator = await this.createOrchestrator(gameVersion, matchId, {
          targetDate,
          slotToUserId,
        });

        try {
          return await orchestrator.getPlayerMatchData({
            gameState: match.gameState as Record<string, unknown>,
            playerSlot,
            playerNames,
          });
        } finally {
          await orchestrator.destroy();
        }
      },
    );
  }

  async getBotActions({ matchId, playerSlot }: SimulatorGetAvailableActionsParams): Promise<{
    gameState: Record<string, unknown>;
    actions: AvailableAction[];
  }> {
    return Sentry.startSpan(
      { name: "simulator.getBotActions", attributes: { matchId, playerSlot } },
      async () => {
        const { gameState, actions } = await this.getPlayerMatchData({
          matchId,
          playerSlot,
        });

        return {
          gameState: gameState || {},
          actions,
        };
      },
    );
  }

  async executeAction({
    matchId,
    actionName,
    playerSlot,
    params,
  }: SimulatorExecuteActionParams): Promise<OrchestrationResult> {
    return Sentry.startSpan(
      { name: "simulator.executeAction", attributes: { matchId, playerSlot, actionName } },
      async () => {
        const { match, gameVersion } = await this.getMatchData(matchId);

        if (!match.gameState) {
          return { success: false, message: "Lobby not started" };
        }

        const { playerNames, slotToUserId } = await this.getMatchPlayerData(matchId);

        const targetDate = (match.gameParameters as { targetDate?: string } | null)?.targetDate;
        const orchestrator = await this.createOrchestrator(gameVersion, matchId, {
          targetDate,
          slotToUserId,
        });
        try {
          return await Sentry.startSpan(
            { name: "orchestrator.executeAction", attributes: { engine: gameVersion.engine } },
            () =>
              orchestrator.executeAction({
                gameState: match.gameState as Record<string, unknown>,
                actionName,
                playerSlot,
                matchId,
                params,
                playerNames,
              }),
          );
        } finally {
          await orchestrator.destroy();
        }
      },
    );
  }

  async revertToSnapshot({
    matchId,
    snapshotId,
  }: RevertToSnapshotParams): Promise<OrchestrationResult> {
    const snapshot = await this.gameSnapshotRepository.findById(snapshotId);
    if (!snapshot) {
      return {
        success: false,
        message: "Snapshot not found",
      };
    }

    const snapshotData = snapshot.snapshotData as unknown as SnapshotData;
    const gameState = snapshotData.gameState;

    await this.matchRepository.updateGameState(matchId, gameState);
    await this.matchEventBroadcaster.broadcastMatchEvent(matchId, {
      type: "snapshot_revert",
      data: { snapshotId },
    });

    return {
      success: true,
      message: "Reverted to snapshot",
      gameState,
    };
  }

  async shutdown(): Promise<void> {
    logger.info("Shutting down Simulator");
    await this.denoPool.shutdown();
    logger.info("Simulator shutdown complete");
  }
}
