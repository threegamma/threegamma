import { GameState, type Player } from "../../sdk";

export const OPERATORS = ["+", "-", "×", "÷"] as const;
export type Operator = (typeof OPERATORS)[number];

export type MathAction =
  | { name: "set_operator"; data: { index: number; operator: Operator } }
  | { name: "submit" }
  | { name: "give_up" };

export const TARGET = 67;

export class MathState extends GameState {
  players: Player[] = [];
  numbers: number[] = [];
  operators: (Operator | null)[] = [];
  solution: Operator[] = [];
  solved = false;
  gaveUp = false;
  attempts = 0;
  timerStartedAt?: number;
  timerEndedAt?: number;
}

export interface MathClientState {
  numbers: number[];
  operators: (Operator | null)[];
  target: number;
  currentResult: number | null;
  solved: boolean;
  gaveUp: boolean;
  solution?: Operator[];
  attempts: number;
  timerStartedAt?: number;
  timerEndedAt?: number;
}
