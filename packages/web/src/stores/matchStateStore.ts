import type { AvailableAction } from "@fifth-door/loom";
import type { ActionMeta } from "@fifth-door/loom-client";
import type { GameEvent } from "@fifth-door/loom-events";
import { create } from "zustand";
import { orpcClient } from "@/lib/api";

interface MatchStateData {
  gameState: Record<string, unknown> | null;
  stateHash: string;
  isGameComplete?: boolean;
  gameTimerAccumulated?: number | null;
  actionMeta?: ActionMeta;
  actions?: AvailableAction[];
  events?: GameEvent[];
}

interface MatchStateStore {
  // Identity - which match/player this state is for
  matchId: number | null;
  playerSlot: number | null;

  // State data
  gameState: Record<string, unknown> | null;

  // Hash to detect duplicate state updates (computed server-side)
  stateHash: string;

  // Game completion state
  isGameComplete: boolean;
  gameTimerAccumulated: number | null;

  // Action that caused the last state update (SSE only, not from load)
  actionMeta: ActionMeta | undefined;

  // Available actions for the current player in this state
  actions: AvailableAction[];

  // Game events (toasts, etc.) from the last action
  events: GameEvent[];

  // Loading state
  isLoading: boolean;
  error: Error | null;

  // Actions - ONE way to load state (from API), ONE way to set state (from data)
  load: (matchId: number, playerSlot: number) => Promise<void>;
  update: (data: MatchStateData) => void;
  clearEvents: () => void;
  reset: () => void;
}

const initialState = {
  matchId: null,
  playerSlot: null,
  gameState: null,
  stateHash: "",
  isGameComplete: false,
  gameTimerAccumulated: null,
  actionMeta: undefined,
  actions: [] as AvailableAction[],
  events: [] as GameEvent[],
  isLoading: true,
  error: null,
};

export const useMatchStateStore = create<MatchStateStore>((set, get) => ({
  ...initialState,

  load: async (matchId: number, playerSlot: number) => {
    const current = get();
    const isNewContext = current.matchId !== matchId || current.playerSlot !== playerSlot;

    // Clear old state and show loading for new match/player context
    if (isNewContext) {
      set({
        matchId,
        playerSlot,
        gameState: null,
        stateHash: "",
        isGameComplete: false,
        gameTimerAccumulated: null,
        actionMeta: undefined,
        actions: [],
        events: [],
        isLoading: true,
        error: null,
      });
    }

    try {
      const data = await orpcClient.matches.state({ matchId, playerSlot });

      // Verify we're still on the same match/player (in case of race)
      if (get().matchId !== matchId || get().playerSlot !== playerSlot) {
        return;
      }

      // Skip full update if state hash matches, but always update completion data
      // (game state hash doesn't change when match completes, only status/results do)
      if (data.stateHash === get().stateHash) {
        set({
          isLoading: false,
          isGameComplete: data.isGameComplete ?? get().isGameComplete,
          gameTimerAccumulated: data.gameTimerAccumulated ?? get().gameTimerAccumulated,
        });
        return;
      }

      set({
        gameState: data.gameState,
        stateHash: data.stateHash,
        isGameComplete: data.isGameComplete ?? false,
        gameTimerAccumulated: data.gameTimerAccumulated ?? null,
        actionMeta: undefined,
        actions: data.actions ?? [],
        events: [],
        isLoading: false,
        error: null,
      });
    } catch (error) {
      // Verify we're still on the same match/player
      if (get().matchId !== matchId || get().playerSlot !== playerSlot) {
        return;
      }

      // Only set error for new context loads, silently fail for refreshes
      if (isNewContext) {
        set({
          error: error instanceof Error ? error : new Error("Failed to fetch match state"),
          isLoading: false,
        });
      }
    }
  },

  update: (data: MatchStateData) => {
    const current = get();
    if (data.stateHash === current.stateHash) {
      if (data.actionMeta) {
        set({ actionMeta: data.actionMeta });
      }
      if (data.events && data.events.length > 0) {
        set({ events: data.events });
      }
      return;
    }
    set({
      gameState: data.gameState,
      stateHash: data.stateHash,
      isGameComplete: data.isGameComplete ?? current.isGameComplete,
      gameTimerAccumulated: data.gameTimerAccumulated ?? current.gameTimerAccumulated,
      actionMeta: data.actionMeta,
      actions: data.actions ?? current.actions,
      events: data.events ?? [],
    });
  },

  clearEvents: () => {
    set({ events: [] });
  },

  reset: () => {
    set(initialState);
  },
}));
