import { create } from "zustand";
import type { WhiteCard, YCAHClientState } from "../state";

interface YCAHStore {
  state: YCAHClientState;
  viewerId: number;
  isComplete: boolean;
  pendingSelection: WhiteCard[];
  czarSelection: string | null;

  sync: (state: YCAHClientState, viewerId: number, isComplete: boolean) => void;
  /** Handles card selection and auto-submission in a single set() call.
   *  Keeps the transition atomic — the card moves from hand to either
   *  pendingSelection or viewerSubmission without intermediate renders. */
  tapCard: (cardId: string, pickCount: number) => void;
  deselectCard: (cardId: string) => void;
  selectSubmission: (id: string) => void;
  markAcked: () => void;
}

const INITIAL_STATE: YCAHClientState = {
  phase: "submitting",
  hand: [],
  players: [],
  currentOrangeCard: null,
  viewerIsCzar: false,
  czarUsername: "",
  hasSubmitted: false,
  viewerSubmission: null,
  submissionCount: 0,
  nonCzarCount: 0,
  submissions: [],
  pickCount: 1,
  winningScore: 5,
  roundResult: null,
};

export const useYCAHStore = create<YCAHStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  pendingSelection: [],
  czarSelection: null,

  // Server state is authoritative. Pending multi-pick selections are
  // preserved across syncs so they aren't lost when other players' actions
  // trigger state updates.
  sync: (serverState, viewerId, isComplete) =>
    set((prev) => {
      if (
        prev.pendingSelection.length > 0 &&
        serverState.phase === "submitting" &&
        !serverState.hasSubmitted
      ) {
        const selectedIds = new Set(prev.pendingSelection.map((c) => c.id));
        return {
          state: { ...serverState, hand: serverState.hand.filter((c) => !selectedIds.has(c.id)) },
          viewerId,
          isComplete,
          pendingSelection: prev.pendingSelection,
        };
      }
      return {
        state: serverState,
        viewerId,
        isComplete,
        pendingSelection: [],
        czarSelection: null,
      };
    }),

  tapCard: (cardId, pickCount) =>
    set((prev) => {
      const card = prev.state.hand.find((c) => c.id === cardId);
      if (!card) return prev;

      const newHand = prev.state.hand.filter((c) => c.id !== cardId);
      const newPending = [...prev.pendingSelection, card];

      if (newPending.length >= pickCount) {
        return {
          state: {
            ...prev.state,
            hand: newHand,
            hasSubmitted: true,
            submissionCount: prev.state.submissionCount + 1,
            viewerSubmission: newPending,
          },
          pendingSelection: [],
        };
      }

      return {
        state: { ...prev.state, hand: newHand },
        pendingSelection: newPending,
      };
    }),

  selectSubmission: (id) =>
    set((prev) => ({ czarSelection: prev.czarSelection === id ? null : id })),

  deselectCard: (cardId) =>
    set((prev) => {
      const card = prev.pendingSelection.find((c) => c.id === cardId);
      if (!card) return prev;
      return {
        state: { ...prev.state, hand: [...prev.state.hand, card] },
        pendingSelection: prev.pendingSelection.filter((c) => c.id !== cardId),
      };
    }),

  markAcked: () =>
    set((prev) => {
      if (!prev.state.roundResult) return prev;
      return {
        state: {
          ...prev.state,
          roundResult: {
            ...prev.state.roundResult,
            hasAcked: true,
            ackedCount: prev.state.roundResult.ackedCount + 1,
          },
        },
      };
    }),
}));
