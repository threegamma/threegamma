import { create } from "zustand";
import type { SpellingBeeClientState } from "../state";

interface SpellingBeeStore {
  state: SpellingBeeClientState;
  viewerId: number;
  isComplete: boolean;

  /** Letters selected by the player (client-side only) */
  selectedLetters: string[];

  /** Overwrite local state with authoritative server state */
  sync: (state: SpellingBeeClientState, viewerId: number, isComplete: boolean) => void;

  /** Add a letter to the current word (client-side only) */
  selectLetter: (letter: string) => void;

  /** Remove the last letter (client-side only) */
  deleteLetter: () => void;

  /** Clear all selected letters (client-side only) */
  clearLetters: () => void;

  /** Shuffle surrounding letters (client-side only, for immediate feedback) */
  shuffleLetters: () => void;
}

const INITIAL_STATE: SpellingBeeClientState = {
  centerLetter: "",
  surroundingLetters: [],
  foundWords: [],
  score: 0,
  maxScore: 0,
  gameOver: false,
};

export const useSpellingBeeStore = create<SpellingBeeStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  selectedLetters: [],

  sync: (state, viewerId, isComplete) =>
    set((prev) => ({
      state,
      viewerId,
      isComplete,
      selectedLetters: prev.selectedLetters,
    })),

  selectLetter: (letter) =>
    set((prev) => ({
      selectedLetters: [...prev.selectedLetters, letter],
    })),

  deleteLetter: () =>
    set((prev) => ({
      selectedLetters: prev.selectedLetters.slice(0, -1),
    })),

  clearLetters: () => set({ selectedLetters: [] }),

  shuffleLetters: () =>
    set((prev) => {
      const letters = [...prev.state.surroundingLetters];
      for (let i = letters.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [letters[i], letters[j]] = [letters[j], letters[i]];
      }
      return {
        state: {
          ...prev.state,
          surroundingLetters: letters,
        },
      };
    }),
}));
