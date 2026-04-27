import type { Game } from "../../sdk";
import { createStandardDeck, deal, Prefabs, shuffle } from "../../sdk";
import { updateStatus } from "./server/helpers";
import { phases } from "./server/phases";
import type { Crazy8sAction, Crazy8sClientState } from "./state";
import { Crazy8sReactState } from "./state";

export type { Crazy8sClientState } from "./state";
export { Crazy8sReactState } from "./state";

export const crazy8sReactGame: Game<Crazy8sReactState, Crazy8sAction, Crazy8sClientState> = {
  manifest: {
    name: "Crazy 8s",
    minPlayers: 2,
    maxPlayers: 6,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: {
      overview: "Classic card-shedding game where 8s are wild.",
      goal: "Be the first player to get rid of all your cards.",
      gameplay: [
        "On your turn, play a card that matches the suit or rank of the top discard.",
        "8s are wild—play them anytime and choose the next suit.",
        "If you can't play, draw from the deck until you can.",
      ],
      end: "The game ends when a player plays their last card.",
    },
    assets: {
      sets: [Prefabs.STANDARD_PLAYING_CARDS, Prefabs.SOUNDS_CARD_ACTIONS, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    setup: async (_services, players) => {
      const state = new Crazy8sReactState();
      state.players = players;

      const deck = shuffle([...createStandardDeck()]);

      const cardsPerPlayer = players.length <= 3 ? 7 : 5;
      for (const player of players) {
        state.hands.set(player.id, deal(deck, cardsPerPlayer));
      }

      state.discardPile = deal(deck, 1);
      state.activeSuit = state.discardPile[0].suit;
      state.drawPile = deck;
      state.currentPlayer = players[0].id;
      updateStatus(state);

      return state;
    },

    clientState: (state, viewerId, _isComplete, phase) => {
      const hand = state.hands.get(viewerId) ?? [];

      const players = state.players.map((p) => ({
        playerId: p.id,
        username: p.username,
        cardCount: p.id === viewerId ? hand.length : (state.hands.get(p.id)?.length ?? 0),
      }));

      const topDiscard =
        state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;

      const selectingSuit = phase === "selectSuit";

      const clientState: Crazy8sClientState = {
        hand,
        players,
        topDiscard,
        drawPileCount: state.drawPile.length,
        activeSuit: state.activeSuit,
        currentPlayer: state.currentPlayer,
        statusMessage: state.statusMessage,
        selectingSuit,
      };

      return clientState;
    },
  },
};
