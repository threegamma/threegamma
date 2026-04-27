import { createGameFactories } from "../../../sdk";
import {
  BASE_PRICES,
  LOCATION_IDS,
  LOCATIONS,
  type LocationId,
  STOCK_IDS,
  type StockId,
  type StonkAction,
  type StonkState,
} from "../state";

const { helper } = createGameFactories<StonkState, StonkAction>();

/** Calculate the current portfolio value */
export function getPortfolioValue(state: StonkState): number {
  let total = 0;
  for (const stockId of STOCK_IDS) {
    const holding = state.portfolio[stockId];
    const price = state.prices[stockId] ?? 0;
    if (holding && holding.quantity > 0) {
      total += holding.quantity * price;
    }
  }
  return total;
}

/** Calculate net worth */
export function getNetWorth(state: StonkState): number {
  return state.cash + getPortfolioValue(state) - state.debt;
}

/** Generate prices for a location with random variance */
export const generatePrices = helper(
  async (services, _state, locationId: LocationId): Promise<Record<string, number>> => {
    const loc = LOCATIONS[locationId];
    const prices: Record<string, number> = {};

    for (const stockId of STOCK_IDS) {
      const base = BASE_PRICES[stockId];
      const variancePct = await services.random.randomInt(-60, 200);
      const variance = (variancePct / 100) * loc.volatility;
      const price = Math.max(1, Math.round(base * (1 + variance)));
      prices[stockId] = price;
    }

    return prices;
  },
);

/** Calculate price changes compared to old prices */
export function calculatePriceChanges(
  oldPrices: Record<string, number>,
  newPrices: Record<string, number>,
): Record<string, string> {
  const changes: Record<string, string> = {};
  for (const stockId of STOCK_IDS) {
    const oldPrice = oldPrices[stockId] ?? 0;
    const newPrice = newPrices[stockId] ?? 0;
    if (newPrice > oldPrice) changes[stockId] = "up";
    else if (newPrice < oldPrice) changes[stockId] = "down";
    else changes[stockId] = "same";
  }
  return changes;
}

/** Event metadata (serializable — no functions) */
const EVENT_DEFS: Array<{
  id: string;
  title: string;
  description: string;
  emoji: string;
}> = [
  {
    id: "short_squeeze",
    title: "🚀 Short Squeeze!",
    description: "Diamond hands pay off — a stock moons!",
    emoji: "🚀",
  },
  {
    id: "rug_pull",
    title: "📉 Rug Pull!",
    description: "Someone pulled the rug — a stock crashes hard!",
    emoji: "📉",
  },
  {
    id: "elon_tweets",
    title: "🐦 Elon Tweets!",
    description: "A certain billionaire just tweeted about a stock...",
    emoji: "🐦",
  },
  {
    id: "sec_investigation",
    title: "🔍 SEC Investigation!",
    description: "The feds are sniffing around — you pay a fine!",
    emoji: "🔍",
  },
  {
    id: "reddit_hype",
    title: "🚂 Reddit Hype Train!",
    description: "This subreddit is going crazy — local stocks pump!",
    emoji: "🚂",
  },
  {
    id: "paper_hands",
    title: "📄 Paper Hands Panic!",
    description: "Everyone is selling! Prices dip across the board.",
    emoji: "📄",
  },
  {
    id: "diamond_hands",
    title: "💎 Diamond Hands Rally!",
    description: "HODLers unite! All stocks pump!",
    emoji: "💎",
  },
  {
    id: "market_crash",
    title: "💥 Market Crash!",
    description: "Everything is red. Absolute bloodbath.",
    emoji: "💥",
  },
  {
    id: "stimulus",
    title: "🎁 Stimulus Check!",
    description: "Free money from the government! +$2,000",
    emoji: "🎁",
  },
  {
    id: "whale_alert",
    title: "🐋 Whale Alert!",
    description: "A whale just market-bought a huge position!",
    emoji: "🐋",
  },
];

/** Apply an event effect by ID */
const applyEventEffect = helper(async (services, state, eventId: string): Promise<void> => {
  const stockIds = [...STOCK_IDS] as string[];

  switch (eventId) {
    case "short_squeeze": {
      const stockId = await services.random.randomChoice(stockIds);
      const multiplier = await services.random.randomInt(3, 5);
      state.prices[stockId] = (state.prices[stockId] ?? 1) * multiplier;
      break;
    }
    case "rug_pull": {
      const stockId = await services.random.randomChoice(stockIds);
      const crashPct = await services.random.randomInt(50, 80);
      state.prices[stockId] = Math.max(
        1,
        Math.round((state.prices[stockId] ?? 1) * (1 - crashPct / 100)),
      );
      break;
    }
    case "elon_tweets": {
      const stockId = await services.random.randomChoice(stockIds);
      const pump = await services.random.randomInt(50, 150);
      state.prices[stockId] = Math.round((state.prices[stockId] ?? 1) * (1 + pump / 100));
      break;
    }
    case "sec_investigation": {
      const fine = await services.random.randomInt(500, 2000);
      state.cash = Math.max(0, state.cash - fine);
      break;
    }
    case "reddit_hype": {
      for (const sid of STOCK_IDS) {
        const pump = await services.random.randomInt(10, 40);
        state.prices[sid] = Math.round((state.prices[sid] ?? 1) * (1 + pump / 100));
      }
      break;
    }
    case "paper_hands": {
      for (const sid of STOCK_IDS) {
        const dip = await services.random.randomInt(5, 20);
        state.prices[sid] = Math.max(1, Math.round((state.prices[sid] ?? 1) * (1 - dip / 100)));
      }
      break;
    }
    case "diamond_hands": {
      for (const sid of STOCK_IDS) {
        const pump = await services.random.randomInt(10, 25);
        state.prices[sid] = Math.round((state.prices[sid] ?? 1) * (1 + pump / 100));
      }
      break;
    }
    case "market_crash": {
      for (const sid of STOCK_IDS) {
        const crash = await services.random.randomInt(20, 50);
        state.prices[sid] = Math.max(1, Math.round((state.prices[sid] ?? 1) * (1 - crash / 100)));
      }
      break;
    }
    case "stimulus": {
      state.cash += 2000;
      break;
    }
    case "whale_alert": {
      const stockId = await services.random.randomChoice(stockIds);
      const pump = await services.random.randomInt(80, 200);
      state.prices[stockId] = Math.round((state.prices[stockId] ?? 1) * (1 + pump / 100));
      break;
    }
  }
});

/** Maybe trigger a random event */
export const maybeEvent = helper(async (services, state): Promise<void> => {
  const roll = await services.random.randomInt(1, 100);
  if (roll > 40) {
    state.currentEvent = null;
    return;
  }

  const eventIndex = await services.random.randomInt(0, EVENT_DEFS.length - 1);
  const eventDef = EVENT_DEFS[eventIndex];

  const oldPrices = { ...state.prices };
  await applyEventEffect(services, state, eventDef.id);
  state.priceChanges = calculatePriceChanges(oldPrices, state.prices);

  state.currentEvent = {
    title: eventDef.title,
    description: eventDef.description,
    emoji: eventDef.emoji,
  };
});

/** Max shares a player can buy of a given stock */
export function maxBuyable(state: StonkState, stockId: StockId): number {
  const price = state.prices[stockId] ?? 0;
  if (price <= 0) return 0;
  return Math.floor(state.cash / price);
}

/** How many shares the player holds */
export function sharesHeld(state: StonkState, stockId: StockId): number {
  return state.portfolio[stockId]?.quantity ?? 0;
}

// ── Perk helpers ──

/** Apply FinTok "Going Viral" perk: double the price of a random stock */
export const applyViralPerk = helper(async (services, state): Promise<void> => {
  const stockIds = [...STOCK_IDS] as string[];
  const viralStock = await services.random.randomChoice(stockIds);
  state.prices[viralStock] = (state.prices[viralStock] ?? 1) * 2;
  state.viralStock = viralStock;
});

/** Generate alpha leak for Crypto Twitter perk */
export const generateAlphaLeak = helper(async (services, state): Promise<void> => {
  // Pick a random other location
  const otherLocations = LOCATION_IDS.filter((id) => id !== state.currentLocation);
  const leakLocation = await services.random.randomChoice([...otherLocations]);
  const loc = LOCATIONS[leakLocation];

  // Pick a random stock and generate its price at that location
  const stockIds = [...STOCK_IDS] as string[];
  const leakStock = await services.random.randomChoice(stockIds);
  const base = BASE_PRICES[leakStock as StockId];
  const variancePct = await services.random.randomInt(-60, 200);
  const variance = (variancePct / 100) * loc.volatility;
  const leakPrice = Math.max(1, Math.round(base * (1 + variance)));

  state.alphaLeak = {
    stockId: leakStock,
    locationName: loc.name,
    price: leakPrice,
  };
});

/** Calculate WSB YOLO bonus shares (+20%) */
export function yoloBonusShares(quantity: number): number {
  return Math.floor(quantity * 0.2);
}

/** Calculate Discord sell price bonus (+25%) */
export function pumpPremiumPrice(basePrice: number): number {
  return Math.round(basePrice * 1.25);
}

/** LinkedIn discount repay amount (50% of debt) */
export function discountRepayAmount(debt: number): number {
  return Math.round(debt * 0.5);
}
