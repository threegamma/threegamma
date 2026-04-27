import { GameState, type Player } from "../../sdk";

// ── Stock definitions ──
export const STOCK_IDS = ["GME", "DOGE", "AMC", "BBBY", "TSLA", "SHIB"] as const;
export type StockId = (typeof STOCK_IDS)[number];

export const STOCK_NAMES: Record<StockId, string> = {
  GME: "GameStonk",
  DOGE: "DogeCoin",
  AMC: "Ape Movies",
  BBBY: "Bed Bath & Bags",
  TSLA: "Space Cars",
  SHIB: "Shiba Inu",
};

export const STOCK_EMOJIS: Record<StockId, string> = {
  GME: "🎮",
  DOGE: "🐕",
  AMC: "🎬",
  BBBY: "🛁",
  TSLA: "🚀",
  SHIB: "🐶",
};

// Base prices per stock
export const BASE_PRICES: Record<StockId, number> = {
  GME: 150,
  DOGE: 8,
  AMC: 25,
  BBBY: 12,
  TSLA: 200,
  SHIB: 2,
};

// ── Location definitions ──
export const LOCATION_IDS = [
  "wsb",
  "crypto_twitter",
  "discord",
  "fintok",
  "linkedin",
  "biz",
] as const;
export type LocationId = (typeof LOCATION_IDS)[number];

export interface LocationPerk {
  name: string;
  emoji: string;
  description: string;
}

export interface LocationDef {
  name: string;
  emoji: string;
  volatility: number;
  description: string;
  perk: LocationPerk;
}

export const LOCATIONS: Record<LocationId, LocationDef> = {
  wsb: {
    name: "r/WallStreetBets",
    emoji: "🦍",
    volatility: 1.5,
    description: "YOLO territory",
    perk: {
      name: "YOLO Bonus",
      emoji: "🎰",
      description: "+20% free shares on every buy",
    },
  },
  crypto_twitter: {
    name: "Crypto Twitter",
    emoji: "🐦",
    volatility: 1.8,
    description: "Wild swings daily",
    perk: {
      name: "Alpha Leak",
      emoji: "🔮",
      description: "See a price hint for another location",
    },
  },
  discord: {
    name: "Discord Alpha",
    emoji: "💬",
    volatility: 2.0,
    description: "Pump & dump HQ",
    perk: {
      name: "Pump Premium",
      emoji: "📢",
      description: "+25% price bonus when selling",
    },
  },
  fintok: {
    name: "FinTok",
    emoji: "📱",
    volatility: 1.3,
    description: "Trend chasers",
    perk: {
      name: "Going Viral",
      emoji: "🔥",
      description: "One stock goes viral — 2x price on arrival",
    },
  },
  linkedin: {
    name: "LinkedIn Finance",
    emoji: "👔",
    volatility: 0.7,
    description: "Safe & boring",
    perk: {
      name: "Safe Harbor",
      emoji: "🛡️",
      description: "No debt interest + repay at 50% discount",
    },
  },
  biz: {
    name: "/biz/",
    emoji: "🤡",
    volatility: 2.5,
    description: "Pure chaos",
    perk: {
      name: "Degen Gamble",
      emoji: "🎲",
      description: "Buys flip: double shares or half shares (50/50)",
    },
  },
};

// ── Random events ──
export interface GameEvent {
  title: string;
  description: string;
  emoji: string;
}

// ── State ──
export interface StockHolding {
  quantity: number;
  avgBuyPrice: number;
}

export class StonkState extends GameState {
  players: Player[] = [];
  cash = 10000;
  turn = 1;
  maxTurns = 30;
  currentLocation: LocationId = "wsb";

  // Current prices at this location
  prices: Record<string, number> = {};

  // Player's portfolio: stockId -> holding info
  portfolio: Record<string, StockHolding> = {};

  // Debt from the broker
  debt = 0;
  debtTakenTurn = 0;

  // Event that just happened (shown to player before they act)
  currentEvent: GameEvent | null = null;

  // Price change indicators: stockId -> "up" | "down" | "same"
  priceChanges: Record<string, string> = {};

  // Track if the player already bought/sold this turn
  hasTraded = false;

  // ── Perk state ──
  // Alpha Leak (Crypto Twitter): price hint for another location
  alphaLeak: { stockId: string; locationName: string; price: number } | null = null;

  // Going Viral (FinTok): which stock went viral (2x price)
  viralStock: string | null = null;

  // Degen Gamble (biz): result of last buy coin flip
  lastDegenResult: "double" | "half" | null = null;
}

// ── Client state ──
export interface ClientLocationInfo {
  name: string;
  emoji: string;
  description: string;
  isCurrent: boolean;
  perk: LocationPerk;
}

export interface StonkClientState {
  cash: number;
  turn: number;
  maxTurns: number;
  currentLocation: LocationId;
  prices: Record<string, number>;
  portfolio: Record<string, StockHolding>;
  debt: number;
  currentEvent: GameEvent | null;
  priceChanges: Record<string, string>;
  netWorth: number;
  portfolioValue: number;
  locations: Record<string, ClientLocationInfo>;
  hasTraded: boolean;
  // Perk data
  alphaLeak: { stockId: string; locationName: string; price: number } | null;
  viralStock: string | null;
  lastDegenResult: "double" | "half" | null;
  currentPerk: LocationPerk;
}

// ── Actions ──
export type TradingAction =
  | { name: "buy"; data: { stockId: string; quantity: number } }
  | { name: "sell"; data: { stockId: string; quantity: number } }
  | { name: "travel"; data: { locationId: string } }
  | { name: "borrow"; data: { amount: number } }
  | { name: "repay" }
  | { name: "discount_repay" }
  | { name: "end_turn" };

export type EventAction = { name: "dismiss_event" };

export type StonkAction = TradingAction | EventAction;
