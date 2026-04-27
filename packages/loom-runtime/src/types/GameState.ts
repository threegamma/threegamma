/**
 * Result for a single player when match ends.
 */
export interface PlayerResult {
  playerId: number;
  outcome: "win" | "loss" | "draw" | "complete" | "eliminated" | "quit";
  score?: number;
  placement?: number;
  metadata?: Record<string, unknown>;
}

/**
 * Player info passed to game on creation.
 */
export interface Player {
  id: number;
  username: string;
  avatarUrl?: string;
}

/**
 * Base interface for game state.
 * Game state must include players array.
 */
export interface GameState {
  players: Player[];
  [key: string]: unknown;
}
