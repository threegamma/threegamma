/**
 * Types for the LoomBotClient.
 */

import type { PlayerResult, SerializedGameState } from "../../sdk/core/GameState";
import type { GameAction } from "../../sdk/core/Phase";

/**
 * Observation of game state for a specific player.
 * This is what a bot/agent receives when observing the game.
 */
export interface BotObservation {
  /** Serialized game state including layout (player-specific view) */
  state: SerializedGameState;

  /** Current game phase */
  phase: string;

  /** Whether the game has ended */
  complete: boolean;

  /** Player results if game is complete */
  results?: PlayerResult[];
}

/**
 * Summary of a single turn/action in game history.
 * Lightweight - doesn't include full state, just action metadata.
 */
export interface TurnSummary {
  /** Turn number (1-indexed) */
  turn: number;

  /** Player who took the action */
  playerId: number;

  /** Type of interaction */
  type: "action";

  /** The action that was taken */
  action?: GameAction;
}

/**
 * Index of game history - lightweight list of turns.
 * Use getStateAtTurn() to fetch full state for a specific turn.
 */
export interface HistoryIndex {
  /** List of all turns */
  turns: TurnSummary[];

  /** Current turn number */
  currentTurn: number;
}

/**
 * Internal snapshot stored for history/rewind functionality.
 * Includes both the turn summary and the full state at that point.
 */
export interface HistorySnapshot<TState> {
  /** Turn summary for index */
  summary: TurnSummary;

  /** Full state before this action was taken */
  stateBefore: TState;

  /** Phase before this action was taken */
  phaseBefore: string;
}
