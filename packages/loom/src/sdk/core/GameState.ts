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
 * Serialized representation of GameState.
 * Framework-known properties with game-specific extensions.
 */
export interface SerializedGameState {
  kind?: "state";
  [key: string]: unknown;
}

/**
 * Base class for game state.
 *
 * Extend this class and define your state fields using plain data.
 * Framework handles serialization automatically.
 *
 * **Supported types:**
 * - Renderables (string, number, boolean)
 * - Arrays of plain data
 * - `Map<K, V>` - Use for per-player data (hands, scores)
 * - `Set<T>` - Use for tracking subsets
 * - Nested plain objects
 *
 * **⚠️ CRITICAL: No getters or methods on state classes.**
 * State is serialized to JSON across worker boundaries. Only data properties
 * survive—getters and methods are lost. For derived/computed values, use
 * standalone helper functions that accept state as a parameter.
 *
 * **Design your state to match game concepts:**
 * - What objects exist? → Arrays or Maps
 * - Who owns what? → `Map<playerId, data>`
 * - Game progress? → Simple fields (currentPlayer, round)
 *
 * @example Card game state
 * ```typescript
 * interface CardData {
 *   id: string;
 *   suit: string;
 *   rank: string;
 * }
 *
 * class Crazy8sState extends GameState {
 *   players: Player[] = [];
 *   currentPlayer: number = 1;
 *
 *   // Per-player hands
 *   hands = new Map<number, CardData[]>();
 *
 *   // Shared piles
 *   drawPile: CardData[] = [];
 *   discardPile: CardData[] = [];
 *
 *   // Game-specific
 *   activeSuit: string | null = null;
 *   statusMessage: string = "";
 * }
 * ```
 *
 * @example Grid game state
 * ```typescript
 * interface MarkData {
 *   id: string;
 *   row: number;
 *   col: number;
 *   symbol: "X" | "O";
 * }
 *
 * class TicTacToeState extends GameState {
 *   players: Player[] = [];
 *   currentPlayer: number = 1;
 *   marks: MarkData[] = [];
 * }
 * ```
 */
export abstract class GameState {
  /** Players in the game. */
  abstract players: Player[];
}
