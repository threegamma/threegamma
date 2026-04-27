import { create } from "zustand";
import type { BiggestAHClientState } from "../state";

interface BiggestAHStore {
  state: BiggestAHClientState;
  viewerId: number;
  isComplete: boolean;
  isSubmitting: boolean;

  sync: (state: BiggestAHClientState, viewerId: number, isComplete: boolean) => void;
  setSubmitting: (value: boolean) => void;
}

const INITIAL_STATE: BiggestAHClientState = {
  contentKey: "",
  postA: null,
  postB: null,
  hasVoted: false,
  playerVote: null,
  tallies: null,
  totalVotes: 0,
  submittedContentKey: null,
};

export const useBiggestAHStore = create<BiggestAHStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  isSubmitting: false,

  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete, isSubmitting: false }),
  setSubmitting: (value) => set({ isSubmitting: value }),
}));
