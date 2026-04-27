import { create } from "zustand";
import type { LocationPerk, StonkClientState } from "../state";

interface StonkStore {
  state: StonkClientState;
  viewerId: number;
  isComplete: boolean;
  // UI state
  activeTab: "trade" | "travel" | "portfolio";
  tradeStock: string | null;
  tradeMode: "buy" | "sell" | null;
  tradeQuantity: number;
  sync: (state: StonkClientState, viewerId: number, isComplete: boolean) => void;
  setActiveTab: (tab: "trade" | "travel" | "portfolio") => void;
  setTradeStock: (stockId: string | null, mode: "buy" | "sell" | null) => void;
  setTradeQuantity: (qty: number) => void;
  resetTrade: () => void;
}

const DEFAULT_PERK: LocationPerk = {
  name: "YOLO Bonus",
  emoji: "🎰",
  description: "+20% free shares on every buy",
};

const INITIAL_STATE: StonkClientState = {
  cash: 10000,
  turn: 1,
  maxTurns: 30,
  currentLocation: "wsb",
  prices: {},
  portfolio: {},
  debt: 0,
  currentEvent: null,
  priceChanges: {},
  netWorth: 10000,
  portfolioValue: 0,
  locations: {},
  hasTraded: false,
  alphaLeak: null,
  viralStock: null,
  lastDegenResult: null,
  currentPerk: DEFAULT_PERK,
};

export const useStore = create<StonkStore>((set) => ({
  state: INITIAL_STATE,
  viewerId: 0,
  isComplete: false,
  activeTab: "trade",
  tradeStock: null,
  tradeMode: null,
  tradeQuantity: 1,

  sync: (state, viewerId, isComplete) =>
    set({
      state,
      viewerId,
      isComplete,
      tradeStock: null,
      tradeMode: null,
      tradeQuantity: 1,
    }),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setTradeStock: (stockId, mode) => set({ tradeStock: stockId, tradeMode: mode, tradeQuantity: 1 }),
  setTradeQuantity: (qty) => set({ tradeQuantity: qty }),
  resetTrade: () => set({ tradeStock: null, tradeMode: null, tradeQuantity: 1 }),
}));
