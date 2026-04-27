import type { AvailableAction } from "@fifth-door/loom";
import type { ServiceError } from "@fifth-door/loom/services";
import type { MatchChannelEvent } from "@fifth-door/loom-events";

export type { ServiceError };

export interface GameExecutionResult {
  success: boolean;
  message: string;
  gameState?: Record<string, unknown>;
  error?: "game_not_ready";
  /** Typed service error for graceful failure handling */
  serviceError?: ServiceError;
}

export interface OrchestrationResult extends GameExecutionResult {
  events?: MatchChannelEvent[];
}

/**
 * Parameters for starting a game
 *
 * gameParameters: Runtime configuration passed from client to game code
 * Convention for daily games: { targetDate: "YYYY-MM-DD" }
 */
export interface StartGameParams {
  playerCount: number;
  matchId?: number;
  gameParameters?: Record<string, unknown>;
  playerNames?: Record<number, string>;
}

export interface ExecuteActionParams {
  gameState: Record<string, unknown>;
  actionName: string;
  playerSlot: number;
  matchId?: number;
  params?: Record<string, unknown>;
  playerNames?: Record<number, string>;
}

export interface GetPlayerMatchDataParams {
  gameState: Record<string, unknown>;
  playerSlot: number;
  playerNames?: Record<number, string>;
}

export interface PlayerMatchData {
  gameState: Record<string, unknown> | null;
  actions: AvailableAction[];
}

export interface RevertToSnapshotParams {
  matchId: number;
  snapshotId: number;
}

// Simulator-specific parameter types (no gameState since Simulator fetches it)
export interface SimulatorStartGameParams {
  matchId: number;
  playerCount: number;
  gameParameters?: Record<string, unknown>;
}

export interface SimulatorExecuteActionParams {
  matchId: number;
  actionName: string;
  playerSlot: number;
  params?: Record<string, unknown>;
}

export interface SimulatorGetAvailableActionsParams {
  matchId: number;
  playerSlot: number;
}

/**
 * Unified orchestrator interface that both implementations must follow
 * This interface defines the contract for orchestrating game operations
 * regardless of the underlying engine implementation
 */
export interface GameOrchestratorInterface {
  startGame(params: StartGameParams): Promise<OrchestrationResult>;
  getPlayerMatchData(params: GetPlayerMatchDataParams): Promise<PlayerMatchData>;
  executeAction(params: ExecuteActionParams): Promise<OrchestrationResult>;
  revertToSnapshot(params: RevertToSnapshotParams): Promise<OrchestrationResult>;
  /** Clean up orchestrator resources. Must be called when done. */
  destroy(): Promise<void>;
}
