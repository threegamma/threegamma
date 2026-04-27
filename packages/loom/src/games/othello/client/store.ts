import { create } from "zustand";
import type { OthelloClientState } from "../state";

interface OthelloStore {
  state: OthelloClientState | null;
  viewerId: number;
  isComplete: boolean;
  sync: (state: OthelloClientState, viewerId: number, isComplete: boolean) => void;
}

export const useOthelloStore = create<OthelloStore>((set) => ({
  state: null,
  viewerId: 0,
  isComplete: false,
  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete }),
}));
