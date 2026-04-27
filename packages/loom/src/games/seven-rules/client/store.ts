import { create } from "zustand";
import type { SevenRulesClientState } from "../state";

interface SevenRulesStore {
  state: SevenRulesClientState;
  viewerId: number;
  isComplete: boolean;
  currentGuess: string;
  isSubmitting: boolean;

  sync: (state: SevenRulesClientState, viewerId: number, isComplete: boolean) => void;
  typeLetter: (letter: string) => void;
  backspace: () => void;
  setSubmitting: (submitting: boolean) => void;
  clearGuess: () => void;
}

const INITIAL_STATE: SevenRulesClientState = {
  requirements: [],
  timerStartedAt: null,
  timerEndedAt: null,
  solved: false,
  winningWord: null,
};

export const useStore = create<SevenRulesStore>((set, get) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  currentGuess: "",
  isSubmitting: false,

  sync: (state, viewerId, isComplete) => {
    const prev = get();
    set({
      state,
      viewerId,
      isComplete,
      isSubmitting: false,
      currentGuess: prev.isSubmitting ? "" : prev.currentGuess,
    });
  },

  typeLetter: (letter) =>
    set((prev) => {
      if (prev.currentGuess.length >= 15) return prev;
      if (prev.isSubmitting || prev.isComplete) return prev;
      return { currentGuess: prev.currentGuess + letter.toUpperCase() };
    }),

  backspace: () =>
    set((prev) => {
      if (prev.isSubmitting) return prev;
      return { currentGuess: prev.currentGuess.slice(0, -1) };
    }),

  setSubmitting: (submitting) => set({ isSubmitting: submitting }),
  clearGuess: () => set({ currentGuess: "" }),
}));
