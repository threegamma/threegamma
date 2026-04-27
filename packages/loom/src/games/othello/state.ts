import { GameState, type Player } from "../../sdk";

export type OthelloAction = { name: "place"; data: number };

export const BOARD_SIZE = 8;
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

export class OthelloState extends GameState {
  players: Player[] = [];
  /** Flat 64-element array: null = empty, 0 = player index 0 (dark), 1 = player index 1 (light) */
  board: Array<number | null> = Array.from({ length: CELL_COUNT }, () => null);
  currentPlayerIndex = 0;
  /** Game ends after 2 consecutive passes (both players unable to move) */
  consecutivePasses = 0;
  /** Board index of the most recent placement, for UI highlighting */
  lastMoveIndex: number | null = null;
}

export interface OthelloClientState {
  board: Array<number | null>;
  currentPlayerIndex: number;
  scores: [number, number];
  players: Array<{ playerId: number; username: string }>;
  lastMoveIndex: number | null;
  gameOver: boolean;
}
