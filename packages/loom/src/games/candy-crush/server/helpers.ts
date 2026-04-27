import { createGameFactories } from "../../../sdk";
import {
  type CandyCrushAction,
  type CandyCrushState,
  type CascadeWave,
  CELL_TYPES,
  type Cell,
  type CellType,
} from "../state";

const { helper } = createGameFactories<CandyCrushState, CandyCrushAction>();

export function buildGridMap(cells: Cell[]): Map<string, Cell> {
  const map = new Map<string, Cell>();
  for (const c of cells) map.set(`${c.row},${c.col}`, c);
  return map;
}

function getCellAt(grid: Map<string, Cell>, row: number, col: number): Cell | undefined {
  return grid.get(`${row},${col}`);
}

export function areAdjacent(a: Cell, b: Cell): boolean {
  return (
    (Math.abs(a.row - b.row) === 1 && a.col === b.col) ||
    (a.row === b.row && Math.abs(a.col - b.col) === 1)
  );
}

export function swapCells(cells: Cell[], idA: string, idB: string): void {
  const a = cells.find((c) => c.id === idA);
  const b = cells.find((c) => c.id === idB);
  if (!a || !b) return;
  [a.row, b.row] = [b.row, a.row];
  [a.col, b.col] = [b.col, a.col];
}

/** Scan the board for all horizontal and vertical runs of 3+ matching types. */
export function findMatches(cells: Cell[], gridSize: number): Set<string> {
  const matched = new Set<string>();
  const grid = buildGridMap(cells);

  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col <= gridSize - 3; col++) {
      const run = collectRun(grid, row, col, 0, 1, gridSize);
      if (run.length >= 3) for (const id of run) matched.add(id);
    }
  }

  for (let col = 0; col < gridSize; col++) {
    for (let row = 0; row <= gridSize - 3; row++) {
      const run = collectRun(grid, row, col, 1, 0, gridSize);
      if (run.length >= 3) for (const id of run) matched.add(id);
    }
  }

  return matched;
}

function collectRun(
  grid: Map<string, Cell>,
  startRow: number,
  startCol: number,
  dRow: number,
  dCol: number,
  gridSize: number,
): string[] {
  const first = getCellAt(grid, startRow, startCol);
  if (!first) return [];
  const ids = [first.id];
  let r = startRow + dRow;
  let c = startCol + dCol;
  while (r < gridSize && c < gridSize) {
    const next = getCellAt(grid, r, c);
    if (!next || next.type !== first.type) break;
    ids.push(next.id);
    r += dRow;
    c += dCol;
  }
  return ids;
}

/** Test whether swapping two cells would create a match, without mutating the board. */
export function wouldCreateMatch(
  cells: Cell[],
  gridSize: number,
  idA: string,
  idB: string,
): boolean {
  const test = cells.map((c) => ({ ...c }));
  swapCells(test, idA, idB);
  return findMatches(test, gridSize).size > 0;
}

function applyGravity(cells: Cell[], gridSize: number): void {
  for (let col = 0; col < gridSize; col++) {
    const colCells = cells.filter((c) => c.col === col).sort((a, b) => a.row - b.row);
    let target = gridSize - 1;
    for (let i = colCells.length - 1; i >= 0; i--) {
      colCells[i].row = target;
      target--;
    }
  }
}

const fillGaps = helper(async (services, state): Promise<Cell[]> => {
  const created: Cell[] = [];
  for (let col = 0; col < state.gridSize; col++) {
    const existing = state.cells.filter((c) => c.col === col);
    const filledRows = new Set(existing.map((c) => c.row));
    for (let row = 0; row < state.gridSize; row++) {
      if (!filledRows.has(row)) {
        state.cellCounter++;
        const type = await services.random.randomChoice([...CELL_TYPES]);
        const cell: Cell = { id: `c${state.cellCounter}`, type, row, col };
        state.cells.push(cell);
        created.push(cell);
      }
    }
  }
  return created;
});

/** Repeatedly find matches, clear, apply gravity, and fill until the board stabilizes. Returns all waves for client animation. */
export const resolveCascade = helper(async (services, state): Promise<CascadeWave[]> => {
  const waves: CascadeWave[] = [];
  let combo = 1;
  let matched = findMatches(state.cells, state.gridSize);

  while (matched.size > 0) {
    const sizeBonus = matched.size > 3 ? matched.size - 2 : 1;
    const scoreGained = 10 * combo * sizeBonus;
    state.score += scoreGained;

    state.cells = state.cells.filter((c) => !matched.has(c.id));
    applyGravity(state.cells, state.gridSize);
    await fillGaps(services, state);

    waves.push({
      matchedIds: Array.from(matched),
      boardAfter: state.cells.map((c) => ({ ...c })),
      combo,
      scoreGained,
    });

    combo++;
    matched = findMatches(state.cells, state.gridSize);
  }

  return waves;
});

/** Fill the board with random cells, rerolling to avoid any starting matches. */
export const generateBoard = helper(async (services, state): Promise<void> => {
  state.cells = [];
  state.cellCounter = 0;

  for (let row = 0; row < state.gridSize; row++) {
    for (let col = 0; col < state.gridSize; col++) {
      let type: CellType = await services.random.randomChoice([...CELL_TYPES]);
      let attempts = 0;
      while (attempts < 20 && wouldPlaceMatch(state.cells, row, col, type)) {
        type = await services.random.randomChoice([...CELL_TYPES]);
        attempts++;
      }
      state.cellCounter++;
      state.cells.push({ id: `c${state.cellCounter}`, type, row, col });
    }
  }

  // Clean up any accidental initial matches
  let matched = findMatches(state.cells, state.gridSize);
  while (matched.size > 0) {
    state.cells = state.cells.filter((c) => !matched.has(c.id));
    applyGravity(state.cells, state.gridSize);
    await fillGaps(services, state);
    matched = findMatches(state.cells, state.gridSize);
  }
});

function wouldPlaceMatch(cells: Cell[], row: number, col: number, type: CellType): boolean {
  const grid = buildGridMap(cells);
  // Only need to check runs ending at (row, col) — cells to the left/above are already placed
  const left1 = getCellAt(grid, row, col - 1);
  const left2 = getCellAt(grid, row, col - 2);
  if (left1 && left2 && left1.type === type && left2.type === type) return true;
  const up1 = getCellAt(grid, row - 1, col);
  const up2 = getCellAt(grid, row - 2, col);
  if (up1 && up2 && up1.type === type && up2.type === type) return true;
  return false;
}

/** Check whether any adjacent swap on the board would produce a match. */
export function hasValidMoves(cells: Cell[], gridSize: number): boolean {
  const grid = buildGridMap(cells);
  for (const cell of cells) {
    const right = getCellAt(grid, cell.row, cell.col + 1);
    if (right && wouldCreateMatch(cells, gridSize, cell.id, right.id)) return true;
    const below = getCellAt(grid, cell.row + 1, cell.col);
    if (below && wouldCreateMatch(cells, gridSize, cell.id, below.id)) return true;
  }
  return false;
}
