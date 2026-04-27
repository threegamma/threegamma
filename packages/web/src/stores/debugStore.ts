import { create } from "zustand";

interface DebugStore {
  selectedPlayer: number;
  setSelectedPlayer: (playerId: number) => void;
}

export const useDebugStore = create<DebugStore>((set) => ({
  selectedPlayer: 1,
  setSelectedPlayer: (playerId) => set({ selectedPlayer: playerId }),
}));
