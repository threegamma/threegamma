import { create } from "zustand";
import type { MemoryClientState } from "../state";

interface MemoryStore {
  state: MemoryClientState | null;
  viewerId: number;
  isComplete: boolean;
  pendingFlipId: string | null;
  sync: (state: MemoryClientState, viewerId: number, isComplete: boolean) => void;
  flipTile: (id: string) => void;
}

export const useMemoryStore = create<MemoryStore>((set) => ({
  state: null,
  viewerId: 0,
  isComplete: false,
  pendingFlipId: null,
  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete, pendingFlipId: null }),
  flipTile: (id) => set({ pendingFlipId: id }),
}));
