import { GameState, type Player } from "../../sdk";
import type { Direction, Mirror, MirrorOrientation, Rock } from "./helpers";

export interface FixedMirror {
  row: number;
  col: number;
  orientation: MirrorOrientation;
}

export interface PuzzleDef {
  level: number;
  name: string;
  lighthouse: { row: number; col: number; direction: Direction };
  ship: { row: number; col: number };
  rocks: Rock[];
  fixedMirrors: FixedMirror[];
  par: number;
}

/**
 * Action types for type-safe client-server communication.
 */
export type PlaceAction = { name: "place"; data: string };
export type RotateAction = { name: "rotate"; data: string };
export type NextLevelAction = { name: "nextLevel" };
export type LighthouseKeeperAction = PlaceAction | RotateAction | NextLevelAction;

/** Server-side game state for Lighthouse Keeper. */
export class LighthouseKeeperReactState extends GameState {
  players: Player[] = [];

  /** All puzzle definitions loaded from content */
  puzzles: PuzzleDef[] = [];

  currentLevel = 1;
  gridSize = 5;

  lighthouseRow = 0;
  lighthouseCol = 0;
  beamDirection: Direction = "E";

  shipRow = 4;
  shipCol = 4;

  /** Immovable obstacles that block the beam */
  rocks: Rock[] = [];
  /** Pre-placed mirrors that cannot be removed (puzzle-specific) */
  fixedMirrors: FixedMirror[] = [];
  /** Player-placed mirrors that reflect the beam */
  mirrors: Mirror[] = [];
  /** Number of mirrors placed this level (for par tracking) */
  mirrorCounter = 0;

  solved = false;
  moves = 0;
  /** Cumulative moves across all levels (for final scoring) */
  totalMoves = 0;
}

// ---------------------------------------------------------------------------
// Client state
// ---------------------------------------------------------------------------

export interface LKClientState {
  currentLevel: number;
  totalLevels: number;
  levelName: string;
  gridSize: number;
  lighthouseRow: number;
  lighthouseCol: number;
  beamDirection: Direction;
  shipRow: number;
  shipCol: number;
  rocks: Rock[];
  fixedMirrors: FixedMirror[];
  mirrors: Mirror[];
  moves: number;
  par: number;
  solved: boolean;
  allComplete: boolean;
}

export interface LKSaveData {
  currentLevel: number;
  totalMoves: number;
}
