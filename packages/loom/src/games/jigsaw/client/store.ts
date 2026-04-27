import { create } from "zustand";
import type { JigsawClientState } from "../state";

interface JigsawStore {
  state: JigsawClientState | null;
  viewerId: number;
  isComplete: boolean;
  /** Grid indices of the group currently being dragged */
  draggedGroup: Set<number> | null;

  sync: (state: JigsawClientState, viewerId: number, isComplete: boolean) => void;
  setDraggedGroup: (indices: number[]) => void;
  clearDraggedGroup: () => void;
}

export const useJigsawStore = create<JigsawStore>((set) => ({
  state: null,
  viewerId: 0,
  isComplete: false,
  draggedGroup: null,

  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete, draggedGroup: null }),
  setDraggedGroup: (indices) => set({ draggedGroup: new Set(indices) }),
  clearDraggedGroup: () => set({ draggedGroup: null }),
}));
