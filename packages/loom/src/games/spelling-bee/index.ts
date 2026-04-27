import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { SpellingBeeAction, SpellingBeeClientState } from "./state";
import { SpellingBeeReactState } from "./state";

export type { SpellingBeeClientState } from "./state";
export { SpellingBeeReactState } from "./state";

export const spellingBeeReactGame: Game<
  SpellingBeeReactState,
  SpellingBeeAction,
  SpellingBeeClientState
> = {
  manifest: {
    name: "Spelling Bee",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Form words using 7 letters in a honeycomb grid.",
      goal: "Find as many words as possible using the available letters.",
      gameplay: [
        "Words must be at least 4 letters long.",
        "Words must include the center letter.",
        "Letters can be used multiple times.",
        "4-letter words score 1 point.",
        "Longer words score 1 point per letter.",
        "Pangrams (using all 7 letters) earn 7 bonus points.",
      ],
      end: "Find all valid words for a perfect score, or give up when stumped.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    onResign: async (services, state, _playerId) => {
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit", score: state.score }],
      };
    },

    setup: async (services, players) => {
      const state = new SpellingBeeReactState();
      state.players = players;

      let letters: string[] = [];
      while (letters.length !== 7) {
        const word = await services.words.getRandomWord({ length: 7 });
        const uniqueLetters = [...new Set(word.toUpperCase().split(""))];
        if (uniqueLetters.length === 7) {
          letters = uniqueLetters;
        }
      }

      const shuffled = await services.random.shuffle(letters);
      state.centerLetter = shuffled[0];
      state.surroundingLetters = shuffled.slice(1);

      return state;
    },

    clientState: (state) => {
      const clientState: SpellingBeeClientState = {
        centerLetter: state.centerLetter,
        surroundingLetters: state.surroundingLetters,
        foundWords: state.foundWords,
        score: state.score,
        maxScore: state.maxScore,
        gameOver: state.gameOver,
      };

      return clientState;
    },
  },
};

export default spellingBeeReactGame;
