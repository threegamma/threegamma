import { create } from "zustand";
import type { MastermindClientState, PegColor } from "../state";
import { CODE_LENGTH } from "../state";

interface MastermindStore {
  state: MastermindClientState;
  viewerId: number;
  isComplete: boolean;
  currentGuess: PegColor[];

  sync: (state: MastermindClientState, viewerId: number, isComplete: boolean) => void;
  addColor: (color: PegColor) => void;
  removeLastColor: () => void;
  clearGuess: () => void;
}

const INITIAL_STATE: MastermindClientState = {
  guesses: [],
  maxGuesses: 10,
  guessesRemaining: 10,
  gameOver: false,
  won: false,
};

export const useMastermindStore = create<MastermindStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  currentGuess: [],

  sync: (state, viewerId, isComplete) =>
    set({
      state,
      viewerId,
      isComplete,
      currentGuess: [],
    }),

  addColor: (color) =>
    set((s) => {
      if (s.currentGuess.length >= CODE_LENGTH || s.isComplete) return s;
      return { currentGuess: [...s.currentGuess, color] };
    }),

  removeLastColor: () => set((s) => ({ currentGuess: s.currentGuess.slice(0, -1) })),

  clearGuess: () => set({ currentGuess: [] }),
}));
