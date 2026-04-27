import { GameState, type Player } from "../../sdk";

export type WordleAction = { name: "guess"; data?: string };

export type LetterStatus = "correct" | "present" | "absent";

export interface EvaluatedLetter {
  char: string;
  status: LetterStatus;
}

export interface EvaluatedGuess {
  letters: EvaluatedLetter[];
}

/**
 * Server-side game state for Wordle (React mode).
 */
export class WordleReactState extends GameState {
  players: Player[] = [];

  /** The secret word to guess */
  secretWord = "";

  /** Number of letters in the word */
  wordLength = 5;

  /** Maximum number of guesses allowed */
  maxGuesses = 6;

  /** Evaluated guesses so far */
  guesses: EvaluatedGuess[] = [];

  /** Timer start timestamp */
  timerStartedAt?: number;

  /** Timer end timestamp (when game ends) */
  timerEndedAt?: number;

  /** Whether the game is over */
  gameOver = false;

  /** Whether the player won */
  won = false;
}

/**
 * Client-visible state shape sent to the React component.
 */
export interface WordleClientState {
  guesses: EvaluatedGuess[];
  maxGuesses: number;
  wordLength: number;
  keyboardStates: Record<string, { color: string }>;
  timerStartedAt?: number;
  timerEndedAt?: number;
  gameOver: boolean;
  won: boolean;
  /** Only revealed when game is over */
  secretWord?: string;
}
