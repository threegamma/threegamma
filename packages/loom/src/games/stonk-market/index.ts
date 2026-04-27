import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { generatePrices, getNetWorth, getPortfolioValue } from "./server/helpers";
import { phases } from "./server/phases";
import type { StonkAction, StonkClientState } from "./state";
import { LOCATION_IDS, LOCATIONS, StonkState } from "./state";

const game: Game<StonkState, StonkAction, StonkClientState> = {
  manifest: {
    name: "Stonk Market",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview:
        "A meme stock trading game inspired by Drug Wars. Travel between internet communities, buy low, sell high, and dodge market chaos.",
      goal: "Maximize your net worth by trading meme stocks across 30 turns.",
      gameplay: [
        "Buy and sell meme stocks at each location.",
        "Travel between internet communities — each has a unique perk!",
        "WSB gives bonus shares, Discord boosts sell prices, /biz/ is a coin flip.",
        "Watch out for random market events and manage your broker debt wisely.",
      ],
      end: "After 30 turns, your final net worth (cash + stocks - debt) is your score.",
    },
    assets: {
      sets: [
        Prefabs.SOUNDS_POINTS,
        Prefabs.SOUNDS_BOARD,
        Prefabs.SOUNDS_QUIZ,
        Prefabs.SOUNDS_GAME_END,
      ],
      images: {
        "stonk-rocket": { description: "Rocket ship made of money going to the moon" },
        "diamond-hands": { description: "Diamond hands holding stock certificates" },
        "ape-trader": { description: "Ape in a suit trading on phone" },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "trading",

    async setup(services, players) {
      const state = new StonkState();
      state.players = players;

      // Generate initial prices for the starting location
      state.prices = await generatePrices(services, state, state.currentLocation);

      // Initialize empty price changes
      for (const stockId of Object.keys(state.prices)) {
        state.priceChanges[stockId] = "same";
      }

      return state;
    },

    clientState(state, _viewerId, _isComplete): StonkClientState {
      const locations: StonkClientState["locations"] = {};
      for (const locId of LOCATION_IDS) {
        const loc = LOCATIONS[locId];
        locations[locId] = {
          name: loc.name,
          emoji: loc.emoji,
          description: loc.description,
          isCurrent: locId === state.currentLocation,
          perk: loc.perk,
        };
      }

      const currentLoc = LOCATIONS[state.currentLocation];

      return {
        cash: state.cash,
        turn: state.turn,
        maxTurns: state.maxTurns,
        currentLocation: state.currentLocation,
        prices: state.prices,
        portfolio: state.portfolio,
        debt: state.debt,
        currentEvent: state.currentEvent,
        priceChanges: state.priceChanges,
        netWorth: getNetWorth(state),
        portfolioValue: getPortfolioValue(state),
        locations,
        hasTraded: state.hasTraded,
        alphaLeak: state.alphaLeak,
        viralStock: state.viralStock,
        lastDegenResult: state.lastDegenResult,
        currentPerk: currentLoc.perk,
      };
    },

    async onResign(_services, state, playerId) {
      const netWorth = getNetWorth(state);
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit" as const, score: Math.max(0, netWorth) }],
      };
    },
  },
};

export default game;
