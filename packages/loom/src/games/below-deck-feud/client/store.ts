import { create } from "zustand";
import type { BelowDeckFeudClientState } from "../state";

interface BelowDeckFeudStore {
  state: BelowDeckFeudClientState;
  viewerId: number;
  isComplete: boolean;
  isSubmitting: boolean;
  currentGuess: string;
  lastGuess: string;

  sync: (state: BelowDeckFeudClientState, viewerId: number, isComplete: boolean) => void;
  setSubmitting: (guess: string) => void;
  clearSubmitting: () => void;
  typeLetter: (char: string) => void;
  backspace: () => void;
  clearGuess: () => void;
}

const INITIAL_STATE: BelowDeckFeudClientState = {
  currentRound: 1,
  totalRounds: 1,
  question: "",
  answers: [],
  strikes: 0,
  maxStrikes: 3,
  roundComplete: false,
  roundScore: 0,
  totalScore: 0,
  timerStartedAt: null,
  timerDuration: 30,
  gameComplete: false,
  allAnswersRevealed: false,
  unrevealedCount: 0,
  tomorrowQuestion: "",
  tomorrowDate: "",
  hasContributed: false,
  contributionSubmitted: false,
};

export const useBelowDeckFeudStore = create<BelowDeckFeudStore>((set) => ({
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

  clearSubmitting: () => set({ isSubmitting: false }),

  typeLetter: (char) => set((s) => ({ currentGuess: s.currentGuess + char })),

  backspace: () => set((s) => ({ currentGuess: s.currentGuess.slice(0, -1) })),

  clearGuess: () => set({ currentGuess: "" }),
}));
