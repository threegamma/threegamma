import type {
  GameSnapshotRepository,
  LoomGameContentRepository,
  MatchLogRepository,
  MatchRepository,
  SnapshotData,
  VotingRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type {
  AvailableAction,
  EffectManifest,
  Game,
  GameAction,
  GameState,
  PhaseResult,
  ServiceContext,
} from "@fifth-door/loom";
import type { ServiceErrorType } from "@fifth-door/loom/services";
import type {
  DenoPoolManager,
  SerializedServiceContext,
  WorkerProgressEvent,
  WorkerRequest,
} from "@fifth-door/loom/worker/DenoPoolManager";
import type { GameEvent, MatchChannelEvent } from "@fifth-door/loom-events";
import { generateRandomUsername } from "@fifth-door/utils";
import type {
  ExecuteActionParams,
  GameOrchestratorInterface,
  GetPlayerMatchDataParams,
  OrchestrationResult,
  PlayerMatchData,
  RevertToSnapshotParams,
  StartGameParams,
} from "./GameOrchestratorInterface";
import type { MatchEventBroadcaster } from "./MatchEventBroadcaster";

/**
 * Loom-specific game state stored in the database.
 * Contains the serialized game state plus Loom metadata.
 */
interface LoomStoredState extends Record<string, unknown> {
  /** Current phase (top of stack) */
  currentPhase: string;
  /** Serialized game state from LoomRoom */
  gameState: Record<string, unknown>;
  /** Whether the game has completed */
  isComplete?: boolean;
}

/**
 * Orchestrator for Loom-based games using worker thread sandboxing.
 * Implements GameOrchestratorInterface to integrate with the existing match system.
 */
export class LoomOrchestrator<TState extends GameState> implements GameOrchestratorInterface {
  private currentPhase: string;

  constructor(
    private game: Game<TState, GameAction>,
    private services: ServiceContext<TState>,
    private denoPool: DenoPoolManager,
    private sourcePath: string,
    private gameSnapshotRepository: GameSnapshotRepository,
    private matchRepository: MatchRepository,
    private matchEventBroadcaster: MatchEventBroadcaster,
    _matchLogRepository?: MatchLogRepository,
    _targetDate?: string,
    private loomGameContentRepository?: LoomGameContentRepository,
    private gameId?: number,
    private slotToUserId: Record<number, string> = {},
    private votingRepository?: VotingRepository,
    private matchId?: number,
  ) {
    this.currentPhase = game.runtime.initialPhase;
  }

  /**
   * Serialize service context for worker communication.
   * Services that require I/O are proxied via IPC.
   */
  private serializeServices(): SerializedServiceContext {
    return {
      effects: {
        // Cast to generic manifest - workers will adapt to specific TState
        manifest: (this.game.runtime.effects || {}) as unknown as EffectManifest,
      },
    };
  }

  /**
   * Resolve the persistent user ID for a player slot.
   * Falls back to the slot string for bots or when no mapping exists.
   */
  private resolvePlayerId(slotPlayerId: string): string {
    const slot = Number(slotPlayerId);
    if (!Number.isNaN(slot) && this.slotToUserId[slot]) {
      return this.slotToUserId[slot];
    }
    return slotPlayerId;
  }

  /**
   * Get actual services for handling IPC service calls.
   */
  private getActualServices(): WorkerRequest["actualServices"] {
    const repo = this.loomGameContentRepository;
    const gid = this.gameId;

    return {
      content: this.services.content,
      playerContent: {
        get: async (slotId, type, key) => {
          if (!repo || !gid) return null;
          const row = await repo.getPlayerContent(gid, this.resolvePlayerId(slotId), type, key);
          return row?.content ?? null;
        },
        set: async (slotId, type, data) => {
          if (!repo || !gid) return;
          await repo.upsertPlayerContent({
            gameId: gid,
            playerId: this.resolvePlayerId(slotId),
            contentType: type,
            content: data,
          });
        },
        setKeyed: async (slotId, type, key, data) => {
          if (!repo || !gid) return;
          await repo.upsertPlayerContent({
            gameId: gid,
            playerId: this.resolvePlayerId(slotId),
            contentType: type,
            key,
            content: data,
          });
        },
        list: async (slotId, type) => {
          if (!repo || !gid) return [];
          const rows = await repo.listPlayerContent(gid, this.resolvePlayerId(slotId), type);
          return rows.map((r) => ({ key: r.key, value: r.content }));
        },
        delete: async (slotId, type, key) => {
          if (!repo || !gid) return false;
          return repo.deletePlayerContent(gid, this.resolvePlayerId(slotId), type, key);
        },
      },
      llm: this.services.llm,
      events: this.services.events,
      words: this.services.words,
      random: this.services.random,
      topics: this.services.topics,
      date: this.services.date,
      // Cast required: TState is erased at runtime, effects are proxied via IPC
      effects: this.services.effects as unknown as WorkerRequest["actualServices"]["effects"],
      embeddings: this.services.embeddings,
      images: this.services.images,
      voting: {
        vote: async (slotId, key, optionId) => {
          if (!this.votingRepository || !gid) return;
          await this.votingRepository.vote({
            gameId: gid,
            key,
            playerId: this.resolvePlayerId(slotId),
            optionId,
            matchId: this.matchId,
          });
        },
        getVote: async (slotId, key) => {
          if (!this.votingRepository || !gid) return null;
          const vote = await this.votingRepository.getVote(gid, key, this.resolvePlayerId(slotId));
          return vote?.optionId ?? null;
        },
        tally: async (key, options) => {
          if (!this.votingRepository || !gid) return {};
          return this.votingRepository.tally(
            gid,
            key,
            options?.matchOnly ? this.matchId : undefined,
          );
        },
      },
    };
  }

  /**
   * Create a progress callback that broadcasts action progress via SSE
   * and stores it in Redis for polling by clients without SSE (e.g., Reddit).
   * Uses the LLM call's progressMessage from the game manifest as the message.
   */
  private createProgressCallback(matchId: number): (event: WorkerProgressEvent) => void {
    return (event: WorkerProgressEvent) => {
      if (event.stage === "llm_call" || event.stage === "llm_retry") {
        const llmCallConfig = this.game.manifest.llm?.calls[event.callId];
        const baseMessage = llmCallConfig?.progressMessage || "Processing...";

        // For retries, append attempt info to help users understand the delay
        const message =
          event.stage === "llm_retry"
            ? `${baseMessage} (retry ${event.attempt}/${event.maxAttempts})`
            : baseMessage;

        // Broadcast via pub/sub for SSE clients
        this.matchEventBroadcaster
          .broadcastMatchEvent(matchId, {
            type: "action_progress",
            data: { stage: event.stage, message },
          })
          .catch((error) => {
            logger.error("Failed to broadcast action progress:", error);
          });

        // Store in Redis for polling clients (Reddit)
        this.matchEventBroadcaster
          .setMatchProgress(matchId, event.stage, message)
          .catch((error) => {
            logger.error("Failed to store action progress:", error);
          });
      }
    };
  }

  private async createSnapshot(
    matchId: number,
    playerSlot: number | null,
    trigger: SnapshotData["trigger"],
    gameState: Record<string, unknown>,
    additionalData?: Partial<SnapshotData>,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    const snapshotData: SnapshotData = {
      trigger,
      gameState,
      ...additionalData,
    };

    try {
      await this.gameSnapshotRepository.create(
        matchId,
        playerSlot,
        trigger,
        snapshotData,
        metadata,
      );
    } catch (error) {
      logger.error("Error creating game snapshot:", error);
    }
  }

  async startGame({
    playerCount,
    matchId,
    gameParameters,
    playerNames,
  }: StartGameParams): Promise<OrchestrationResult> {
    try {
      // Create players with lobby names if available, otherwise generate random names
      const players = Array.from({ length: playerCount }, (_, i) => ({
        id: i + 1,
        username: playerNames?.[i + 1] ?? generateRandomUsername(),
      }));

      logger.info("[LoomOrchestrator] startGame settings passed to worker", {
        gameParameters,
        sourcePath: this.sourcePath,
        gameId: this.gameId,
      });

      // Execute onCreate in worker
      const result = await this.denoPool.executeAction({
        bundlePath: this.sourcePath,
        action: "onCreate",
        args: { players, settings: gameParameters },
        services: this.serializeServices(),
        actualServices: this.getActualServices(),
      });

      if (!result.success || !result.result) {
        // Check for typed service error in the worker result
        if (result.error?.errorType && result.error.errorType !== "unknown") {
          return {
            success: false,
            message: `Failed to start game: ${result.error.message}`,
            serviceError: {
              type: result.error.errorType,
              message: result.error.message,
              details: result.error.details,
            },
          };
        }
        throw new Error(result.error?.message || "Failed to create game in worker");
      }

      const { state, currentPhase } = result.result as {
        state: Record<string, unknown>;
        currentPhase: string;
      };

      this.currentPhase = currentPhase;

      const storedState: LoomStoredState = {
        currentPhase: this.currentPhase,
        gameState: state,
        isComplete: false,
      };

      if (matchId) {
        await this.matchRepository.updateGameState(matchId, storedState);
        await this.createSnapshot(matchId, null, "game_started", storedState);

        await this.matchEventBroadcaster.broadcastMatchEvent(matchId, {
          type: "game_start",
          data: { playerCount },
        });
      }

      // Collect events emitted during game creation
      const gameEvents = result.events || [];

      // Generate player_turn_start event for first player
      const events = [
        ...gameEvents,
        { type: "player_turn_start" as const, data: { playerId: 1 } },
      ] as MatchChannelEvent[];

      return {
        success: true,
        message: "Game started",
        gameState: storedState,
        events,
      };
    } catch (error) {
      logger.error("Error starting Loom game:", error);

      // Extract typed error info if available (from worker IPC)
      const errorWithType = error as Error & {
        errorType?: ServiceErrorType | "unknown";
        details?: Record<string, unknown>;
      };

      const result: OrchestrationResult = {
        success: false,
        message: `Failed to start game: ${error instanceof Error ? error.message : "Unknown error"}`,
      };

      // Include serviceError if we have a known typed error (not "unknown")
      if (errorWithType.errorType && errorWithType.errorType !== "unknown") {
        result.serviceError = {
          type: errorWithType.errorType,
          message: errorWithType.message,
          details: errorWithType.details,
        };
      }

      return result;
    }
  }

  async getPlayerMatchData({
    gameState,
    playerSlot,
    playerNames,
  }: GetPlayerMatchDataParams): Promise<PlayerMatchData> {
    const loomState = gameState as unknown as LoomStoredState;

    try {
      const result = await this.denoPool.executeAction({
        bundlePath: this.sourcePath,
        action: "getClientStateAndActions",
        currentPhase: loomState.currentPhase,
        serializedState: loomState.gameState,
        isComplete: loomState.isComplete,
        args: { playerId: playerSlot },
        services: this.serializeServices(),
        actualServices: this.getActualServices(),
      });

      const combined =
        result.success && result.result
          ? (result.result as {
              clientState: Record<string, unknown>;
              actions: AvailableAction[];
            })
          : undefined;

      const playerState: Record<string, unknown> = {
        ...(combined?.clientState ?? {}),
        ...(playerNames ? { playerNames } : {}),
      };

      return { gameState: playerState, actions: combined?.actions ?? [] };
    } catch (error) {
      logger.error("Error in getPlayerMatchData:", error);
      return { gameState: null, actions: [] };
    }
  }

  async executeAction({
    gameState,
    actionName,
    playerSlot,
    matchId,
    params,
    playerNames: _playerNames,
  }: ExecuteActionParams): Promise<OrchestrationResult> {
    try {
      if (matchId === undefined) {
        return {
          success: false,
          message: "Match ID is required for action execution",
        };
      }

      const loomState = gameState as unknown as LoomStoredState;

      await this.createSnapshot(matchId, playerSlot, "player_action", gameState, {
        actionName,
        params,
      });

      const events: GameEvent[] = [];
      const onProgress = this.createProgressCallback(matchId);

      const workerResult = await this.denoPool.executeAction({
        bundlePath: this.sourcePath,
        action: "onAction",
        currentPhase: loomState.currentPhase,
        serializedState: loomState.gameState,
        args: {
          playerId: playerSlot,
          action: { name: actionName, data: (params as Record<string, unknown>)?.data },
        },
        services: this.serializeServices(),
        actualServices: this.getActualServices(),
        onProgress,
      });

      if (!workerResult.success || !workerResult.result) {
        // Check for typed service error in the worker result
        if (workerResult.error?.errorType && workerResult.error.errorType !== "unknown") {
          // Clear progress on error
          if (matchId !== undefined) {
            await this.matchEventBroadcaster.clearMatchProgress(matchId).catch(() => {});
          }
          return {
            success: false,
            message: `Failed to execute action: ${workerResult.error.message}`,
            serviceError: {
              type: workerResult.error.errorType,
              message: workerResult.error.message,
              details: workerResult.error.details,
            },
          };
        }
        throw new Error(workerResult.error?.message || "Failed to execute action in worker");
      }

      const result = workerResult.result as PhaseResult<TState> & {
        state: Record<string, unknown>;
        currentPhase: string;
        isComplete?: boolean;
      };

      this.currentPhase = result.currentPhase;

      const newStoredState: LoomStoredState = {
        currentPhase: this.currentPhase,
        gameState: result.state,
        isComplete: result.isComplete,
      };

      await this.matchRepository.updateGameState(matchId, newStoredState);

      await this.createSnapshot(matchId, playerSlot, "player_action", newStoredState, {
        actionName,
        params,
      });

      await this.matchEventBroadcaster.broadcastMatchEvent(matchId, {
        type: "player_action_executed",
        data: {
          playerSlot,
          actionName,
          success: true,
        },
      });

      // Extract and broadcast events emitted during phase execution
      // Events are collected locally in Deno and returned with the worker result
      const phaseEvents = workerResult.events || [];

      for (const event of phaseEvents) {
        events.push(event as GameEvent);
        await this.matchEventBroadcaster.broadcastMatchEvent(matchId, event as GameEvent);
      }

      // Check for game completion
      if (result.complete && result.results) {
        const winners = result.results.filter(
          (r: { playerId: number; outcome: string }) => r.outcome === "win",
        );
        const winner = winners.length > 0 ? winners[0].playerId : null;

        events.push({
          type: "match_complete",
          data: {
            winner,
            results: result.results as Array<{ playerId: number; outcome: string }>,
          },
        });

        await this.matchEventBroadcaster.broadcastMatchEvent(matchId, {
          type: "match_complete",
          data: { winner, results: result.results as Array<{ playerId: number; outcome: string }> },
        });
      }

      // Clear progress now that action is complete
      await this.matchEventBroadcaster.clearMatchProgress(matchId);

      return {
        success: true,
        message: result.push
          ? `Pushed ${result.push}`
          : result.pop
            ? "Popped phase"
            : "Action executed",
        gameState: newStoredState,
        events,
      };
    } catch (error) {
      // Clear progress on error too
      if (matchId !== undefined) {
        await this.matchEventBroadcaster.clearMatchProgress(matchId).catch(() => {});
      }
      logger.error("Error executing Loom action:", error);

      // Extract typed error info if available (from worker IPC)
      const errorWithType = error as Error & {
        errorType?: ServiceErrorType | "unknown";
        details?: Record<string, unknown>;
      };

      const result: OrchestrationResult = {
        success: false,
        message: `Failed to execute action: ${error instanceof Error ? error.message : "Unknown error"}`,
      };

      // Include serviceError if we have a known typed error (not "unknown")
      if (errorWithType.errorType && errorWithType.errorType !== "unknown") {
        result.serviceError = {
          type: errorWithType.errorType,
          message: errorWithType.message,
          details: errorWithType.details,
        };
      }

      return result;
    }
  }

  async revertToSnapshot({
    matchId,
    snapshotId,
  }: RevertToSnapshotParams): Promise<OrchestrationResult> {
    try {
      const snapshot = await this.gameSnapshotRepository.findById(snapshotId);
      if (!snapshot) {
        return {
          success: false,
          message: "Snapshot not found",
        };
      }

      const snapshotData = snapshot.snapshotData as unknown as SnapshotData;
      const storedState = snapshotData.gameState as LoomStoredState;

      // Update match state
      await this.matchRepository.updateGameState(matchId, storedState);

      // Update current phase
      this.currentPhase = storedState.currentPhase;

      await this.matchEventBroadcaster.broadcastMatchEvent(matchId, {
        type: "snapshot_revert",
        data: { snapshotId },
      });

      return {
        success: true,
        message: "Reverted to snapshot",
        gameState: storedState,
      };
    } catch (error) {
      logger.error("Error reverting Loom snapshot:", error);
      return {
        success: false,
        message: `Failed to revert: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }

  async destroy(): Promise<void> {
    // No local resources to clean up - worker pool is managed by Simulator
  }
}
