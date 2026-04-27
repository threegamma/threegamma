import type { ActionMeta } from "@fifth-door/loom-client";
import { create } from "zustand";
import type { TacticsClientState } from "../state";

interface QueueEntry {
  state: TacticsClientState;
  actionMeta?: ActionMeta;
}

const QUEUE_SKIP_THRESHOLD = 3;

interface TacticsArenaStore {
  displayState: TacticsClientState;
  viewerId: number;
  isComplete: boolean;

  stateQueue: QueueEntry[];
  isAnimating: boolean;
  currentQueueEntry: QueueEntry | null;

  sync: (
    state: TacticsClientState,
    viewerId: number,
    isComplete: boolean,
    actionMeta?: ActionMeta,
  ) => void;
  onAnimationComplete: () => void;

  placeUnit: (unitId: string, cellId: string) => void;
  selectUnit: (unitId: string) => void;
  moveUnit: (unitId: string, toCellId: string) => void;
  attackUnit: (unitId: string, targetCellId: string) => void;
}

const INITIAL_STATE: TacticsClientState = {
  phase: "setup",
  grid: [],
  gridSize: 8,
  units: [],
  currentPlayerId: 0,
  selectedUnitId: null,
  mode: "select",
  turn: 1,
  gameOver: false,
  winnerId: null,
  setupComplete: [],
  players: [],
  unplacedUnits: [],
  playerIndex: 0,
};

function processNext(
  get: () => TacticsArenaStore,
  set: (partial: Partial<TacticsArenaStore>) => void,
) {
  const { stateQueue } = get();
  if (stateQueue.length === 0) {
    set({ currentQueueEntry: null });
    return;
  }

  if (stateQueue.length > QUEUE_SKIP_THRESHOLD) {
    const latest = stateQueue[stateQueue.length - 1];
    set({
      displayState: latest.state,
      stateQueue: [],
      currentQueueEntry: null,
    });
    return;
  }

  const [next, ...rest] = stateQueue;
  set({ stateQueue: rest });

  set({ currentQueueEntry: next, isAnimating: true });
}

export const useTacticsArenaStore = create<TacticsArenaStore>((set, get) => ({
  displayState: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  stateQueue: [],
  isAnimating: false,
  currentQueueEntry: null,

  sync: (state, viewerId, isComplete, actionMeta) => {
    const store = get();
    set({ viewerId, isComplete });

    const hasMoveDelta = (): boolean => {
      const prev = store.displayState.units;
      const next = state.units;
      return next.some(
        (u) =>
          u.cellId !== null &&
          prev.some((p) => p.id === u.id && p.cellId !== null && p.cellId !== u.cellId),
      );
    };

    const shouldQueue = actionMeta ?? hasMoveDelta();

    if (!shouldQueue) {
      set({ displayState: state, stateQueue: [], currentQueueEntry: null, isAnimating: false });
      return;
    }

    const entry: QueueEntry = { state, actionMeta: actionMeta ?? undefined };
    const newQueue = [...store.stateQueue, entry];
    set({ stateQueue: newQueue });

    if (!store.isAnimating) {
      processNext(get, set);
    }
  },

  onAnimationComplete: () => {
    const { currentQueueEntry } = get();
    if (!currentQueueEntry) return;
    set({
      displayState: currentQueueEntry.state,
      currentQueueEntry: null,
      isAnimating: false,
    });
    processNext(get, set);
  },

  placeUnit: (unitId, cellId) =>
    set((prev) => {
      const unit = prev.displayState.units.find((u) => u.id === unitId);
      if (!unit || unit.cellId !== null) return prev;

      const grid = prev.displayState.grid.map((c) =>
        c.id === cellId ? { ...c, unitId: unitId } : c,
      );
      const units = prev.displayState.units.map((u) => (u.id === unitId ? { ...u, cellId } : u));
      const unplacedUnits = prev.displayState.unplacedUnits.filter((u) => u.id !== unitId);

      return {
        displayState: {
          ...prev.displayState,
          grid,
          units,
          unplacedUnits,
          selectedUnitId: null,
        },
      };
    }),

  selectUnit: (unitId) =>
    set((prev) => ({
      displayState: {
        ...prev.displayState,
        selectedUnitId: prev.displayState.selectedUnitId === unitId ? null : unitId,
      },
    })),

  moveUnit: (unitId, toCellId) =>
    set((prev) => {
      const unit = prev.displayState.units.find((u) => u.id === unitId);
      if (!unit || !unit.cellId) return prev;

      const fromCellId = unit.cellId;
      const grid = prev.displayState.grid.map((c) => {
        if (c.id === fromCellId) return { ...c, unitId: null };
        if (c.id === toCellId) return { ...c, unitId: unitId };
        return c;
      });
      const units = prev.displayState.units.map((u) =>
        u.id === unitId ? { ...u, cellId: toCellId } : u,
      );

      return {
        displayState: {
          ...prev.displayState,
          grid,
          units,
          selectedUnitId: null,
        },
      };
    }),

  attackUnit: (unitId, targetCellId) =>
    set((prev) => {
      const defender = prev.displayState.units.find((u) => u.cellId === targetCellId);
      const attacker = prev.displayState.units.find((u) => u.id === unitId);
      if (!attacker || !defender) return prev;

      const newHp = Math.max(0, defender.hp - attacker.attack);
      const units = prev.displayState.units.map((u) =>
        u.id === defender.id ? { ...u, hp: newHp } : u,
      );

      let grid = prev.displayState.grid;
      if (newHp <= 0) {
        grid = prev.displayState.grid.map((c) =>
          c.id === targetCellId ? { ...c, unitId: null } : c,
        );
        const updatedUnits = units.map((u) => (u.id === defender.id ? { ...u, cellId: null } : u));
        return {
          displayState: {
            ...prev.displayState,
            grid,
            units: updatedUnits,
            selectedUnitId: null,
          },
        };
      }

      return {
        displayState: {
          ...prev.displayState,
          units,
          selectedUnitId: null,
        },
      };
    }),
}));
