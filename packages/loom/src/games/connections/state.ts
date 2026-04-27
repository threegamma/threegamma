import { GameState, type Player } from "../../sdk";

export type ConnectionsAction = { name: "guess"; data?: number[] };

export type Difficulty = 0 | 1 | 2 | 3;

export const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  0: "#f9df6d", // Yellow
  1: "#a0c35a", // Green
  2: "#b0c4ef", // Blue
  3: "#ba81c5", // Purple
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  0: "Straightforward",
  1: "Moderate",
  2: "Tricky",
  3: "Devious",
};

export interface Category {
  name: string;
  words: string[];
  difficulty: Difficulty;
}

/** A word on the unsolved board with its hidden category assignment. */
export interface BoardWord {
  word: string;
  categoryIndex: number;
}

export class ConnectionsState extends GameState {
  players: Player[] = [];
  categories: Category[] = [];
  board: BoardWord[] = [];
  solvedCategories: number[] = [];
  mistakesRemaining = 4;
  /** Board indices of prior guess attempts, to prevent duplicate guesses */
  previousGuesses: number[][] = [];
  /** Whether the most recent wrong guess had 3 of 4 words from one category */
  lastGuessOneAway = false;
  /** Puzzle start time; earlier completion yields a higher score */
  timerStartedAt: number | null = null;
}

export interface ClientCategory {
  name: string;
  words: string[];
  difficulty: Difficulty;
  color: string;
}

export interface ClientBoardWord {
  index: number;
  word: string;
}

export interface ConnectionsClientState {
  solvedCategories: ClientCategory[];
  board: ClientBoardWord[];
  mistakesRemaining: number;
  totalCategories: number;
  previousGuessWasOneAway: boolean;
  timerStartedAt: number | null;
}
