import { create } from "zustand";
import type { CandyCrushClientState, CascadeWave, Cell } from "../state";

/**
 * Animation phase state machine:
 *   idle → swapping → matching → settling → (next wave → matching | done → idle)
 *   idle → swapping → bouncing → idle  (rejected swap)
 *
 * Each phase runs for a fixed duration, then advance() transitions to the next.
 * sync() receives server state and initiates the appropriate animation sequence.
 */
type AnimPhase = "idle" | "swapping" | "matching" | "settling" | "bouncing";

interface ScoreFloater {
  id: string;
  x: number;
  y: number;
  score: number;
  combo: number;
}

interface CandyCrushStore {
  state: CandyCrushClientState | null;
  viewerId: number;
  isComplete: boolean;
  gridSize: number;

  animPhase: AnimPhase;
  waveIndex: number;
  displayCells: Cell[];
  displayScore: number;
  matchedIds: Set<string>;
  localSelectedId: string | null;
  cascadeId: number;

  pendingSwap: [string, string] | null;
  preSwapCells: Cell[];

  scoreFloaters: ScoreFloater[];
  shakeIntensity: number;

  prevPositions: Map<string, number>;
  fallDistances: Map<string, number>;
  newCellIds: Set<string>;

  sync: (state: CandyCrushClientState, viewerId: number, isComplete: boolean) => void;
  selectCell: (id: string | null) => void;
  startSwap: (fromId: string, toId: string) => void;
  advance: () => void;
  clearShake: () => void;
  removeFloater: (id: string) => void;
}

const EMPTY_SET = new Set<string>();
const EMPTY_MAP = new Map<string, number>();

let cascadeCounter = 0;
let floaterCounter = 0;

export const useCandyCrushStore = create<CandyCrushStore>((set, get) => ({
  state: null,
  viewerId: 0,
  isComplete: false,
  gridSize: 8,

  animPhase: "idle",
  waveIndex: 0,
  displayCells: [],
  displayScore: 0,
  matchedIds: EMPTY_SET,
  localSelectedId: null,
  cascadeId: 0,

  pendingSwap: null,
  preSwapCells: [],

  scoreFloaters: [],
  shakeIntensity: 0,

  prevPositions: EMPTY_MAP,
  fallDistances: EMPTY_MAP,
  newCellIds: EMPTY_SET,

  startSwap: (fromId, toId) => {
    const { displayCells, animPhase } = get();
    if (animPhase !== "idle") return;
    const swapped = computeSwappedBoard(displayCells, fromId, toId);
    if (swapped === displayCells) return;
    set({
      preSwapCells: displayCells,
      pendingSwap: [fromId, toId],
      displayCells: swapped,
      animPhase: "swapping",
      localSelectedId: null,
    });
  },

  sync: (newState, viewerId, isComplete) => {
    const prev = get();
    const hasCascade = newState.cascade && newState.cascade.length > 0 && newState.swappedIds;

    if (prev.pendingSwap) {
      if (hasCascade) {
        cascadeCounter++;
        set({
          state: newState,
          viewerId,
          isComplete,
          gridSize: newState.gridSize,
          displayScore: prev.displayScore,
          animPhase: "swapping",
          waveIndex: 0,
          matchedIds: EMPTY_SET,
          cascadeId: cascadeCounter,
          pendingSwap: null,
          preSwapCells: [],
          prevPositions: buildPositionMap(prev.displayCells),
          fallDistances: EMPTY_MAP,
          newCellIds: EMPTY_SET,
        });
      } else {
        set({
          state: newState,
          viewerId,
          isComplete,
          gridSize: newState.gridSize,
          displayCells: prev.preSwapCells,
          animPhase: "bouncing",
          pendingSwap: null,
          preSwapCells: [],
        });
      }
      return;
    }

    if (hasCascade && prev.animPhase === "idle" && prev.displayCells.length > 0) {
      const [idA, idB] = newState.swappedIds!;
      const cellA = prev.displayCells.find((c) => c.id === idA);
      const cellB = prev.displayCells.find((c) => c.id === idB);
      const preCascadeCells =
        cellA && cellB ? computeSwappedBoard(prev.displayCells, idA, idB) : newState.cells;

      cascadeCounter++;
      set({
        state: newState,
        viewerId,
        isComplete,
        gridSize: newState.gridSize,
        displayCells: preCascadeCells,
        displayScore: prev.displayScore,
        animPhase: "swapping",
        waveIndex: 0,
        matchedIds: EMPTY_SET,
        localSelectedId: null,
        cascadeId: cascadeCounter,
        prevPositions: buildPositionMap(preCascadeCells),
        fallDistances: EMPTY_MAP,
        newCellIds: EMPTY_SET,
      });
    } else if (prev.animPhase === "idle") {
      const positions = buildPositionMap(newState.cells);
      const { fallDistances, newCellIds } = computeFallData(prev.prevPositions, newState.cells);
      set({
        state: newState,
        viewerId,
        isComplete,
        gridSize: newState.gridSize,
        displayCells: newState.cells,
        displayScore: newState.score,
        animPhase: "idle",
        matchedIds: EMPTY_SET,
        localSelectedId: null,
        prevPositions: positions,
        fallDistances,
        newCellIds,
      });
    } else {
      set({ state: newState, viewerId, isComplete });
    }
  },

  selectCell: (id) => set({ localSelectedId: id }),

  advance: () => {
    const { animPhase, waveIndex, state, cascadeId, displayCells, pendingSwap } = get();

    if (animPhase === "bouncing") {
      set({ animPhase: "idle" });
      return;
    }

    // Swap timer fired before server confirmed — hold position until sync() arrives
    if (animPhase === "swapping" && pendingSwap) return;

    if (!state?.cascade || state.cascade.length === 0) {
      set({
        animPhase: "idle",
        displayCells: state?.cells ?? [],
        displayScore: state?.score ?? 0,
        scoreFloaters: [],
        shakeIntensity: 0,
      });
      return;
    }
    const waves = state.cascade;

    if (animPhase === "swapping") {
      set({
        animPhase: "matching",
        matchedIds: new Set(waves[0].matchedIds),
      });
      return;
    }

    if (animPhase === "matching") {
      const wave = waves[waveIndex];
      if (!wave) {
        set({
          animPhase: "idle",
          displayCells: state.cells,
          displayScore: state.score,
          matchedIds: EMPTY_SET,
          scoreFloaters: [],
          shakeIntensity: 0,
        });
        return;
      }

      const { fallDistances, newCellIds } = computeTransition(displayCells, wave);
      const floater = createFloater(displayCells, wave);
      const shake = wave.combo >= 2 ? Math.min(wave.combo - 1, 3) : 0;

      set({
        animPhase: "settling",
        matchedIds: EMPTY_SET,
        displayCells: wave.boardAfter,
        displayScore: get().displayScore + wave.scoreGained,
        prevPositions: buildPositionMap(wave.boardAfter),
        fallDistances,
        newCellIds,
        scoreFloaters: floater ? [...get().scoreFloaters, floater] : get().scoreFloaters,
        shakeIntensity: shake,
      });
      return;
    }

    if (animPhase === "settling") {
      if (get().cascadeId !== cascadeId) return;
      const nextIdx = waveIndex + 1;
      if (nextIdx < waves.length) {
        set({
          animPhase: "matching",
          waveIndex: nextIdx,
          matchedIds: new Set(waves[nextIdx].matchedIds),
          fallDistances: EMPTY_MAP,
          newCellIds: EMPTY_SET,
          shakeIntensity: 0,
        });
      } else {
        set({
          animPhase: "idle",
          displayCells: state.cells,
          displayScore: state.score,
          fallDistances: EMPTY_MAP,
          newCellIds: EMPTY_SET,
          scoreFloaters: [],
          shakeIntensity: 0,
        });
      }
    }
  },

  clearShake: () => set({ shakeIntensity: 0 }),
  removeFloater: (id) =>
    set((s) => ({ scoreFloaters: s.scoreFloaters.filter((f) => f.id !== id) })),
}));

function createFloater(displayCells: Cell[], wave: CascadeWave): ScoreFloater | null {
  const matched = displayCells.filter((c) => wave.matchedIds.includes(c.id));
  if (matched.length === 0) return null;
  const avgRow = matched.reduce((s, c) => s + c.row, 0) / matched.length;
  const avgCol = matched.reduce((s, c) => s + c.col, 0) / matched.length;
  floaterCounter++;
  return {
    id: `f${floaterCounter}`,
    x: avgCol,
    y: avgRow,
    score: wave.scoreGained,
    combo: wave.combo,
  };
}

function computeSwappedBoard(cells: Cell[], idA: string, idB: string): Cell[] {
  const cellA = cells.find((c) => c.id === idA);
  const cellB = cells.find((c) => c.id === idB);
  if (!cellA || !cellB) return cells;
  return cells.map((c) => {
    if (c.id === idA) return { ...c, row: cellB.row, col: cellB.col };
    if (c.id === idB) return { ...c, row: cellA.row, col: cellA.col };
    return c;
  });
}

function buildPositionMap(cells: Cell[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const c of cells) map.set(c.id, c.row);
  return map;
}

function computeFallData(
  prevPositions: Map<string, number>,
  cells: Cell[],
): { fallDistances: Map<string, number>; newCellIds: Set<string> } {
  if (prevPositions.size === 0) return { fallDistances: EMPTY_MAP, newCellIds: EMPTY_SET };
  const fallDistances = new Map<string, number>();
  const newCellIds = new Set<string>();
  for (const c of cells) {
    const prev = prevPositions.get(c.id);
    if (prev === undefined) {
      newCellIds.add(c.id);
      fallDistances.set(c.id, c.row + 1);
    } else if (c.row > prev) {
      fallDistances.set(c.id, c.row - prev);
    }
  }
  return { fallDistances, newCellIds };
}

function computeTransition(
  displayCells: Cell[],
  wave: CascadeWave,
): { fallDistances: Map<string, number>; newCellIds: Set<string> } {
  const removedIds = new Set(wave.matchedIds);
  const surviving = displayCells.filter((c) => !removedIds.has(c.id));
  const prevPositions = buildPositionMap(surviving);
  return computeFallData(prevPositions, wave.boardAfter);
}
