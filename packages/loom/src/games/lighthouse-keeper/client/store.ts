import { create } from "zustand";
import type { Mirror, MirrorOrientation } from "../helpers";
import type { LKClientState } from "../state";

interface LKStore {
  state: LKClientState;
  viewerId: number;
  isComplete: boolean;

  sync: (state: LKClientState, viewerId: number, isComplete: boolean) => void;
  placeMirror: (row: number, col: number) => void;
  rotateMirror: (mirrorId: string) => void;
}

let optimisticCounter = 0;

const INITIAL_STATE: LKClientState = {
  currentLevel: 1,
  totalLevels: 10,
  levelName: "",
  gridSize: 5,
  lighthouseRow: 0,
  lighthouseCol: 0,
  beamDirection: "E",
  shipRow: 4,
  shipCol: 4,
  rocks: [],
  fixedMirrors: [],
  mirrors: [],
  moves: 0,
  par: 0,
  solved: false,
  allComplete: false,
};

export const useLKStore = create<LKStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,

  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete }),

  placeMirror: (row, col) =>
    set((prev) => {
      optimisticCounter++;
      const mirror: Mirror = {
        id: `opt-mirror-${optimisticCounter}`,
        row,
        col,
        orientation: "/" as MirrorOrientation,
      };
      return {
        state: {
          ...prev.state,
          mirrors: [...prev.state.mirrors, mirror],
          moves: prev.state.moves + 1,
        },
      };
    }),

  rotateMirror: (mirrorId) =>
    set((prev) => {
      const mirror = prev.state.mirrors.find((m) => m.id === mirrorId);
      if (!mirror) return prev;

      if (mirror.orientation === "/") {
        return {
          state: {
            ...prev.state,
            mirrors: prev.state.mirrors.map((m) =>
              m.id === mirrorId ? { ...m, orientation: "\\" as MirrorOrientation } : m,
            ),
            moves: prev.state.moves + 1,
          },
        };
      }

      return {
        state: {
          ...prev.state,
          mirrors: prev.state.mirrors.filter((m) => m.id !== mirrorId),
          moves: prev.state.moves + 1,
        },
      };
    }),
}));
