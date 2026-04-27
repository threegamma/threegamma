import { create } from "zustand";
import type { Crazy8sClientState } from "../state";

interface Crazy8sStore {
  state: Crazy8sClientState;
  viewerId: number;
  isComplete: boolean;

  /** Overwrite local state with authoritative server state */
  sync: (state: Crazy8sClientState, viewerId: number, isComplete: boolean) => void;

  /** Optimistically play a card — removes from hand, sets as top discard */
  playCard: (cardId: string) => void;

  /** Optimistically draw — decrements pile count and disables draw */
  drawCard: () => void;
}

const INITIAL_STATE: Crazy8sClientState = {
  hand: [],
  players: [],
  topDiscard: null,
  drawPileCount: 0,
  activeSuit: undefined,
  currentPlayer: 0,
  statusMessage: "",
  selectingSuit: false,
};

export const useCrazy8sStore = create<Crazy8sStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,

  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete }),

  playCard: (cardId) =>
    set((prev) => {
      const card = prev.state.hand.find((c) => c.id === cardId);
      if (!card) return prev;
      return {
        state: {
          ...prev.state,
          hand: prev.state.hand.filter((c) => c.id !== cardId),
          topDiscard: card,
        },
      };
    }),

  drawCard: () =>
    set((prev) => ({
      state: {
        ...prev.state,
        drawPileCount: Math.max(0, prev.state.drawPileCount - 1),
      },
    })),
}));
