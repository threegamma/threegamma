import { create } from "zustand";
import type { SystemStabilityClientState } from "../state";

interface StabilityStore {
  state: SystemStabilityClientState;
  viewerId: number;
  isComplete: boolean;

  // Local UI state
  selectedNodeId: string | null;
  hoveredNodeId: string | null;

  sync: (state: SystemStabilityClientState, viewerId: number, isComplete: boolean) => void;
  selectNode: (nodeId: string | null) => void;
  hoverNode: (nodeId: string | null) => void;
}

const INITIAL_STATE: SystemStabilityClientState = {
  nodes: [],
  connections: [],
  interactions: [],
  connectionBudget: 10,
  connectionBudgetSpent: 0,
  budgetRemaining: 10,
  requiredNegativeConnections: 2,
  currentNegativeConnections: 0,
  negativeConnectionsMet: false,
  siltActive: false,
  siltConnected: false,
  phase: "building",
  scenario: null,
  scenarioResult: null,
  round: 1,
  maxRounds: 3,
  totalScore: 0,
  roundScores: [],
  currentStability: 0,
};

export const useStabilityStore = create<StabilityStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  selectedNodeId: null,
  hoveredNodeId: null,

  sync: (state, viewerId, isComplete) =>
    set((prev) => ({
      state,
      viewerId,
      isComplete,
      // Clear selection when phase changes or on new round
      selectedNodeId: prev.state.phase !== state.phase ? null : prev.selectedNodeId,
    })),

  selectNode: (nodeId) =>
    set((prev) => ({
      selectedNodeId: prev.selectedNodeId === nodeId ? null : nodeId,
    })),

  hoverNode: (nodeId) => set({ hoveredNodeId: nodeId }),
}));
