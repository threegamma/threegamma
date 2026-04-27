/**
 * Pure game logic for Lighthouse Keeper — shared by server (win checking)
 * and client (beam visualization). No framework imports, no side effects.
 */

export type Direction = "N" | "E" | "S" | "W";
export type MirrorOrientation = "/" | "\\";

export interface Mirror {
  id: string;
  row: number;
  col: number;
  orientation: MirrorOrientation;
}

export interface Rock {
  row: number;
  col: number;
}

export interface BeamPoint {
  row: number;
  col: number;
}

/** Snapshot of the board for beam tracing: grid config, lighthouse, ship, obstacles, and mirrors. */
export interface BoardState {
  gridSize: number;
  lighthouseRow: number;
  lighthouseCol: number;
  beamDirection: Direction;
  shipRow: number;
  shipCol: number;
  rocks: Rock[];
  mirrors: Mirror[];
  fixedMirrors?: Array<{ row: number; col: number; orientation: MirrorOrientation }>;
}

const DIRECTION_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  E: { dr: 0, dc: 1 },
  S: { dr: 1, dc: 0 },
  W: { dr: 0, dc: -1 },
};

const SLASH_REFLECT: Record<Direction, Direction> = { N: "E", E: "N", S: "W", W: "S" };
const BACKSLASH_REFLECT: Record<Direction, Direction> = { N: "W", W: "N", S: "E", E: "S" };

export function isInBounds(gridSize: number, row: number, col: number): boolean {
  return row >= 0 && row < gridSize && col >= 0 && col < gridSize;
}

export function isOccupied(board: BoardState, row: number, col: number): boolean {
  if (row === board.lighthouseRow && col === board.lighthouseCol) return true;
  if (row === board.shipRow && col === board.shipCol) return true;
  if (board.rocks.some((r) => r.row === row && r.col === col)) return true;
  return false;
}

export function getMirrorAt(mirrors: Mirror[], row: number, col: number): Mirror | undefined {
  return mirrors.find((m) => m.row === row && m.col === col);
}

export function canPlaceMirror(board: BoardState, row: number, col: number): boolean {
  if (!isInBounds(board.gridSize, row, col)) return false;
  if (isOccupied(board, row, col)) return false;
  if (getMirrorAt(board.mirrors, row, col)) return false;
  if (board.fixedMirrors?.some((m) => m.row === row && m.col === col)) return false;
  return true;
}

export function reflectDirection(dir: Direction, orientation: MirrorOrientation): Direction {
  return orientation === "/" ? SLASH_REFLECT[dir] : BACKSLASH_REFLECT[dir];
}

interface TraceResult {
  path: BeamPoint[];
  reachedShip: boolean;
}

/** Walk the beam from the lighthouse, reflecting off mirrors, stopping at rocks or grid edges. Returns path and whether it reached the ship. */
export function traceBeam(board: BoardState): TraceResult {
  const allMirrors = board.fixedMirrors
    ? [...board.mirrors, ...board.fixedMirrors.map((m, i) => ({ ...m, id: `fixed-${i}` }))]
    : board.mirrors;

  const path: BeamPoint[] = [{ row: board.lighthouseRow, col: board.lighthouseCol }];
  const visited = new Set<string>();

  let row = board.lighthouseRow;
  let col = board.lighthouseCol;
  let dir = board.beamDirection;
  const maxSteps = board.gridSize * board.gridSize * 4;

  for (let i = 0; i < maxSteps; i++) {
    const delta = DIRECTION_DELTAS[dir];
    row += delta.dr;
    col += delta.dc;

    if (!isInBounds(board.gridSize, row, col)) break;

    const key = `${row},${col},${dir}`;
    if (visited.has(key)) break;
    visited.add(key);

    path.push({ row, col });

    if (row === board.shipRow && col === board.shipCol) {
      return { path, reachedShip: true };
    }

    if (board.rocks.some((r) => r.row === row && r.col === col)) {
      path.pop();
      break;
    }

    const mirror = getMirrorAt(allMirrors, row, col);
    if (mirror) {
      dir = reflectDirection(dir, mirror.orientation);
    }
  }

  return { path, reachedShip: false };
}

/** Returns 'row,col' strings for all cells the beam passes through. */
export function getIlluminatedSet(board: BoardState): Set<string> {
  const { path } = traceBeam(board);
  return new Set(path.map((p) => `${p.row},${p.col}`));
}

export const DIRECTION_ARROWS: Record<Direction, string> = { N: "↑", E: "→", S: "↓", W: "←" };

export const MIRROR_SYMBOLS: Record<MirrorOrientation, string> = { "/": "╱", "\\": "╲" };
