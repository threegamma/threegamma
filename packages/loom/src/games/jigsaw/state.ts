import { GameState, type Player } from "../../sdk";

export interface Piece {
  id: string;
  /** Position in the solved puzzle (0 to gridSize²-1) */
  originalIndex: number;
  /** Current position on the grid */
  currentIndex: number;
}

export interface PuzzleOption {
  seed: string;
  name: string;
}

export const GRID_SIZES = [3, 4, 5] as const;
export type GridSize = (typeof GRID_SIZES)[number];

export class JigsawState extends GameState {
  players: Player[] = [];
  gridSize: GridSize = 4;
  pieces: Piece[] = [];
  imageUrl = "";
  puzzleTitle = "";
  moves = 0;
  timerStartedAt = 0;
  hasStarted = false;
  puzzleOptions: PuzzleOption[] = [];
  dailySeed = "";
  thumbnailUrls: Record<string, string> = {};
}

export interface JigsawClientState {
  gridSize: GridSize;
  pieces: Piece[];
  imageUrl: string;
  puzzleTitle: string;
  moves: number;
  timerStartedAt: number;
  hasStarted: boolean;
  joinedEdges: Array<{ from: number; to: number; direction: "right" | "down" }>;
  isSolved: boolean;
  /** Connected groups of grid indices — pieces in the same group move together */
  connectedGroups: number[][];
  puzzleOptions: PuzzleOption[];
  dailySeed: string;
  thumbnailUrls: Record<string, string>;
}

export type StartGameAction = {
  name: "start_game";
  data: { seed: string; name: string; gridSize: GridSize };
};
export type SwapAction = { name: "swap"; data: { fromIndex: number; toIndex: number } };
export type JigsawAction = StartGameAction | SwapAction;
