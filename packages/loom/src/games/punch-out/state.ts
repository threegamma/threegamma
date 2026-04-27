import { GameState, type Player } from "../../sdk";

export interface ActiveBoxer {
  id: number;
  /** X position as percentage (0-100) */
  x: number;
  /** Y position as percentage (0-100) */
  y: number;
  appearedAt: number;
  durationMs: number;
}

export class BoxerState extends GameState {
  players: Player[] = [];
  score = 0;
  hits = 0;
  misses = 0;
  streak = 0;
  bestStreak = 0;
  gameStartedAt: number | null = null;
  timerStartedAt: number | null = null;
  timerDurationSeconds = 30;
  boxer: ActiveBoxer | null = null;
  nextBoxerId = 1;
}

export type BoxerAction =
  | { name: "punch"; data: { boxerId: number } }
  | { name: "boxer_escaped"; data: { boxerId: number } }
  | { name: "miss_punch" }
  | { name: "endGame" };

export interface BoxerClientState {
  score: number;
  hits: number;
  misses: number;
  streak: number;
  bestStreak: number;
  gameStartedAt: number | null;
  timerDurationSeconds: number;
  boxer: ActiveBoxer | null;
}
