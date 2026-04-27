import { create } from "zustand";
import type { RedditSaysClientState } from "../state";

interface RedditSaysStore {
  state: RedditSaysClientState;
  viewerId: number;
  isComplete: boolean;
  isSubmitting: boolean;
  currentGuess: string;
  lastGuess: string;

  sync: (state: RedditSaysClientState, viewerId: number, isComplete: boolean) => void;
  setSubmitting: (guess: string) => void;
  typeLetter: (char: string) => void;
  backspace: () => void;
  clearGuess: () => void;
}

const INITIAL_STATE: RedditSaysClientState = {
  phase: "submitAnswer",
  question: "",
  tomorrowQuestion: "",
  hasSubmittedTomorrow: false,
  answers: [],
  score: 0,
  lives: 3,
  timerStartedAt: null,
  roundComplete: false,
  isPerfectRound: false,
};

export const useRedditSaysStore = create<RedditSaysStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  isSubmitting: false,
  currentGuess: "",
  lastGuess: "",

  sync: (state, viewerId, isComplete) =>
    set({
      state,
      viewerId,
      isComplete,
      isSubmitting: false,
      currentGuess: "",
      lastGuess: "",
    }),

  setSubmitting: (guess) => set({ isSubmitting: true, lastGuess: guess }),

  typeLetter: (char) => set((s) => ({ currentGuess: s.currentGuess + char })),

  backspace: () => set((s) => ({ currentGuess: s.currentGuess.slice(0, -1) })),

  clearGuess: () => set({ currentGuess: "" }),
}));
