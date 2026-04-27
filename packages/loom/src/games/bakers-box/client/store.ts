import { create } from "zustand";
import { calculateBoxSum, getBoxCells } from "../server/helpers";
import type { BakersBoxClientState, Coord } from "../state";

interface DragState {
  start: Coord;
  current: Coord;
}

interface SelectionState {
  start: Coord;
  end: Coord;
}

interface BakersBoxStore {
  state: BakersBoxClientState;
  viewerId: number;
  isComplete: boolean;

  /** Active pointer drag (while finger/mouse is down) */
  drag: DragState | null;
  /** Persisted selection (stays visible after drag ends) */
  selection: SelectionState | null;

  sync: (state: BakersBoxClientState, viewerId: number, isComplete: boolean) => void;
  startDrag: (coord: Coord) => void;
  updateDrag: (coord: Coord) => void;
  endDrag: () => {
    cells: Coord[];
    sum: number;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null;
  clearSelection: () => void;

  getActiveCells: () => Coord[];
  getActiveSum: () => number;
  hasActiveSelection: () => boolean;
}

const INITIAL_STATE: BakersBoxClientState = {
  grid: [],
  timerStartedAt: null,
  timerDurationSeconds: 4 * 60,
  score: 0,
  boxesShipped: 0,
};

export const useBakersBoxStore = create<BakersBoxStore>((set, get) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  drag: null,
  selection: null,

  sync: (state, viewerId, isComplete) =>
    set((s) => {
      const gridChanged = JSON.stringify(state.grid) !== JSON.stringify(s.state.grid);
      return {
        state,
        viewerId,
        isComplete,
        drag: null,
        selection: gridChanged ? null : s.selection,
      };
    }),

  startDrag: (coord) =>
    set(() => ({
      drag: { start: coord, current: coord },
      selection: null,
    })),

  updateDrag: (coord) =>
    set((s) => {
      if (!s.drag) return s;
      return { drag: { ...s.drag, current: coord } };
    }),

  endDrag: () => {
    const { drag, state } = get();
    if (!drag) return null;

    const { start, current } = drag;
    const cells = getBoxCells(start.x, start.y, current.x, current.y);
    const sum = calculateBoxSum(cells, state.grid);

    set({
      drag: null,
      selection: { start, end: current },
    });

    return { cells, sum, startX: start.x, startY: start.y, endX: current.x, endY: current.y };
  },

  clearSelection: () => set({ drag: null, selection: null }),

  getActiveCells: () => {
    const { drag, selection } = get();
    if (drag) {
      return getBoxCells(drag.start.x, drag.start.y, drag.current.x, drag.current.y);
    }
    if (selection) {
      return getBoxCells(selection.start.x, selection.start.y, selection.end.x, selection.end.y);
    }
    return [];
  },

  getActiveSum: () => {
    const { state } = get();
    const cells = get().getActiveCells();
    return calculateBoxSum(cells, state.grid);
  },

  hasActiveSelection: () => {
    const { drag, selection } = get();
    return drag !== null || selection !== null;
  },
}));
