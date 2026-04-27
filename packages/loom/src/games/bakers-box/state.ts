import { GameState, type Player } from "../../sdk";

export interface Coord {
  x: number;
  y: number;
}

export type ShipBoxAction = {
  name: "shipBox";
  data?: { startX: number; startY: number; endX: number; endY: number };
};
export type EndGameAction = { name: "endGame" };
export type BakersBoxAction = ShipBoxAction | EndGameAction;

export class BakersBoxState extends GameState {
  players: Player[] = [];

  /** 2D grid of numbers (null = empty/shipped cell). grid[y][x]. */
  grid: (number | null)[][] = [];

  /** Timestamp when the timer started (ms since epoch) */
  timerStartedAt: number | null = null;
  timerDurationSeconds = 4 * 60;

  score = 0;
  boxesShipped = 0;
}

export interface BakersBoxClientState {
  grid: (number | null)[][];
  timerStartedAt: number | null;
  timerDurationSeconds: number;
  score: number;
  boxesShipped: number;
}
