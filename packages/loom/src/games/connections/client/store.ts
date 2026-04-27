import { create } from "zustand";
import type { ConnectionsClientState } from "../state";

interface ConnectionsStore {
  state: ConnectionsClientState;
  viewerId: number;
  isComplete: boolean;
  selected: Set<number>;

  sync: (state: ConnectionsClientState, viewerId: number, isComplete: boolean) => void;
  toggleWord: (index: number) => void;
  clearSelection: () => void;
  shuffleBoard: () => void;
}

const INITIAL_STATE: ConnectionsClientState = {
  solvedCategories: [],
  board: [],
  mistakesRemaining: 4,
  totalCategories: 4,
  previousGuessWasOneAway: false,
  timerStartedAt: null,
};

export const useConnectionsStore = create<ConnectionsStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  selected: new Set(),

  sync: (state, viewerId, isComplete) =>
    set({
      state,
      viewerId,
      isComplete,
      selected: new Set(),
    }),

  toggleWord: (index) =>
    set((s) => {
      const next = new Set(s.selected);
      if (next.has(index)) {
        next.delete(index);
      } else if (next.size < 4) {
        next.add(index);
      }
      return { selected: next };
    }),

  clearSelection: () => set({ selected: new Set() }),

  shuffleBoard: () =>
    set((s) => {
      const shuffled = [...s.state.board];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return { state: { ...s.state, board: shuffled }, selected: new Set() };
    }),
}));
