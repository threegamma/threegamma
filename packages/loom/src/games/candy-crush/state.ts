import { GameState, type Player } from "../../sdk";

export const CELL_TYPES = ["🍬", "🍭", "🍫", "🍪", "🍩", "🧁"] as const;
export type CellType = (typeof CELL_TYPES)[number];

export interface Cell {
  id: string;
  type: CellType;
  row: number;
  col: number;
}

/** A single step in a cascade: which cells matched, the board after clearing + filling, and points earned. */
export interface CascadeWave {
  matchedIds: string[];
  boardAfter: Cell[];
  combo: number;
  scoreGained: number;
}

export type CandyCrushAction = { name: "swap"; data: { fromId: string; toId: string } };

export class CandyCrushState extends GameState {
  players: Player[] = [];
  gridSize = 8;
  cells: Cell[] = [];
  /** Monotonic counter for generating unique cell IDs */
  cellCounter = 0;
  score = 0;
  moves = 0;
  maxMoves = 30;
  /** Full cascade sequence from the last swap; drives client animation playback */
  cascade: CascadeWave[] | null = null;
  /** The two cell IDs from the swap that triggered the current cascade */
  swappedIds: [string, string] | null = null;
}

export interface CandyCrushClientState {
  gridSize: number;
  cells: Cell[];
  score: number;
  moves: number;
  maxMoves: number;
  cascade: CascadeWave[] | null;
  swappedIds: [string, string] | null;
}
