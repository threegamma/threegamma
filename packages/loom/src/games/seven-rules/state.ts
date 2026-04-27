import { GameState, type IconKey, type Player } from "../../sdk";

export type RequirementType =
  | "startsWith"
  | "endsWith"
  | "contains"
  | "notContains"
  | "length"
  | "minLength"
  | "maxLength"
  | "hasDouble"
  | "vowelCount"
  | "consonantCount"
  | "containsSubstring"
  | "nthLetter";

export interface Requirement {
  type: RequirementType;
  icon: IconKey;
  description: string;
  param: string | number;
  position?: number;
}

export interface GuessResult {
  word: string;
  results: boolean[];
  timestamp: number;
}

export class SevenRulesState extends GameState {
  players: Player[] = [];
  requirements: Requirement[] = [];
  guesses: GuessResult[] = [];
  timerStartedAt: number | null = null;
  timerEndedAt: number | null = null;
  solved = false;
  winningWord: string | null = null;
  targetWord: string | null = null;
}

export interface SevenRulesClientState {
  requirements: Requirement[];
  timerStartedAt: number | null;
  timerEndedAt: number | null;
  solved: boolean;
  winningWord: string | null;
}

export type SevenRulesAction = { name: "guess"; data?: string } | { name: "give_up" };
