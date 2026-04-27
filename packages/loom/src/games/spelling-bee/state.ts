import { GameState, type Player } from "../../sdk";

export type SpellingBeeAction =
  | { name: "submit"; data?: string }
  | { name: "shuffle" }
  | { name: "give_up" }
  | { name: "confirm_give_up" }
  | { name: "cancel_give_up" };

/**
 * Server-side game state for Spelling Bee (React mode).
 * Note: selectedLetters is managed client-side only.
 */
export class SpellingBeeReactState extends GameState {
  players: Player[] = [];

  /** The center letter (required in all words) */
  centerLetter = "";

  /** The 6 surrounding letters */
  surroundingLetters: string[] = [];

  /** Words found by the player */
  foundWords: string[] = [];

  /** Total possible points */
  maxScore = 0;

  /** Current score */
  score = 0;

  /** Whether the game is over */
  gameOver = false;

  /** Whether the player is confirming give up */
  pendingGiveUp = false;
}

/**
 * Client-visible state shape sent to the React component.
 */
export interface SpellingBeeClientState {
  /** The center letter (required in all words) */
  centerLetter: string;
  /** The 6 surrounding letters */
  surroundingLetters: string[];
  /** Words found by the player */
  foundWords: string[];
  /** Current score */
  score: number;
  /** Total possible points */
  maxScore: number;
  /** Whether the game is over */
  gameOver: boolean;
}
