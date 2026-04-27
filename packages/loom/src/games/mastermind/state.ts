import { GameState, type Player } from "../../sdk";

export const COLORS = ["red", "blue", "green", "yellow", "orange", "purple"] as const;
export type PegColor = (typeof COLORS)[number];

export type MastermindAction = { name: "guess"; data?: PegColor[] };

// Peg colors are fixed game-piece identities, not theme tokens.
// A "red peg" must be recognizably red regardless of game theme.
// These are used as data (state → inline style), not as CSS classes.
export const COLOR_HEX: Record<PegColor, string> = {
  red: "#ef4444",
  blue: "#3b82f6",
  green: "#22c55e",
  yellow: "#eab308",
  orange: "#f97316",
  purple: "#8b5cf6",
};

export const CODE_LENGTH = 4;
export const MAX_GUESSES = 10;

/** exact = correct color in correct position; colorMatch = correct color in wrong position. */
export interface GuessFeedback {
  exact: number;
  colorMatch: number;
}

export interface EvaluatedGuess {
  colors: PegColor[];
  feedback: GuessFeedback;
}

export class MastermindState extends GameState {
  players: Player[] = [];
  secretCode: PegColor[] = [];
  guesses: EvaluatedGuess[] = [];
  maxGuesses = MAX_GUESSES;
  gameOver = false;
  won = false;
  timerStartedAt?: number;
  timerEndedAt?: number;
}

export interface MastermindClientState {
  guesses: EvaluatedGuess[];
  maxGuesses: number;
  guessesRemaining: number;
  gameOver: boolean;
  won: boolean;
  secretCode?: PegColor[];
  timerStartedAt?: number;
  timerEndedAt?: number;
}
