import { create } from "zustand";
import type { MathClientState, Operator } from "../state";

const INITIAL_STATE: MathClientState = {
  numbers: [],
  operators: [],
  target: 67,
  currentResult: null,
  solved: false,
  gaveUp: false,
  attempts: 0,
};

interface MathStore {
  state: MathClientState;
  viewerId: number;
  isComplete: boolean;
  localOperators: (Operator | null)[];
  hardMode: boolean;
  sync: (state: MathClientState, viewerId: number, isComplete: boolean) => void;
  setOperator: (index: number, operator: Operator) => void;
  toggleHardMode: () => void;
}

export const useMathStore = create<MathStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  localOperators: [],
  hardMode: false,

  sync: (state, viewerId, isComplete) =>
    set({
      state,
      viewerId,
      isComplete,
      localOperators: [...state.operators],
    }),

  setOperator: (index, operator) =>
    set((s) => {
      const newOps = [...s.localOperators];
      newOps[index] = operator;
      return { localOperators: newOps };
    }),

  toggleHardMode: () => set((s) => ({ hardMode: !s.hardMode })),
}));
