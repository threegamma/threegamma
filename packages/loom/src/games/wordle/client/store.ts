import { create } from "zustand";
import type { WordleClientState } from "../state";

interface WordleStore {
  state: WordleClientState;
  viewerId: number;
  isComplete: boolean;

  /** Current typed guess (not yet submitted) */
  currentGuess: string;

  /** Whether we're waiting for server response */
  isSubmitting: boolean;

  /** Sync server state */
  sync: (state: WordleClientState, viewerId: number, isComplete: boolean) => void;

  /** Type a letter */
  typeLetter: (letter: string) => void;

  /** Delete last letter */
  backspace: () => void;

  /** Set submitting state */
  setSubmitting: (submitting: boolean) => void;
}

const INITIAL_STATE: WordleClientState = {
  guesses: [],
  maxGuesses: 6,
  wordLength: 5,
  keyboardStates: {},
  gameOver: false,
  won: false,
};

export const useWordleStore = create<WordleStore>((set, get) => ({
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
      if (prev.currentGuess.length >= prev.state.wordLength) return prev;
      if (prev.isSubmitting || prev.isComplete) return prev;
      return { currentGuess: prev.currentGuess + letter.toUpperCase() };
    }),

  backspace: () =>
    set((prev) => {
      if (prev.isSubmitting) return prev;
      return { currentGuess: prev.currentGuess.slice(0, -1) };
    }),

  setSubmitting: (submitting) => set({ isSubmitting: submitting }),
}));
