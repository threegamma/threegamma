import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { getKeyboardStates } from "./helpers";
import { phases } from "./server/phases";
import type { WordleAction, WordleClientState } from "./state";
import { WordleReactState } from "./state";

export type { WordleClientState } from "./state";
export { WordleReactState } from "./state";

export const wordleReactGame: Game<WordleReactState, WordleAction, WordleClientState> = {
  manifest: {
    name: "Wordle",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "low_score",
    playStyle: "standard",
    description: {
      overview: "Guess the 5-letter word in 6 tries.",
      goal: "Figure out the secret word using color-coded hints.",
      gameplay: [
        "Type a 5-letter word and submit your guess.",
        "Green means the letter is correct and in the right spot.",
        "Yellow means the letter is in the word but wrong spot.",
        "Gray means the letter is not in the word.",
      ],
      end: "Win by guessing the word, or lose after 6 wrong guesses.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "guessing",

    setup: async (_services, players) => {
      const state = new WordleReactState();
      state.players = players;
      return state;
    },

    onResign: async (services, state, playerId) => {
      state.timerEndedAt = await services.date.now();

      await services.events.toast({
        message: `The word was ${state.secretWord}`,
        type: "info",
      });
      await services.events.playSound("lose-sound");

      // No score for quit - only wins appear on leaderboard
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit" }],
      };
    },

    clientState: (state, _viewerId, isComplete) => {
      const clientState: WordleClientState = {
        guesses: state.guesses,
        maxGuesses: state.maxGuesses,
        wordLength: state.wordLength,
        keyboardStates: getKeyboardStates(state.guesses),
        timerStartedAt: state.timerStartedAt,
        timerEndedAt: state.timerEndedAt,
        gameOver: state.gameOver,
        won: state.won,
        secretWord: isComplete ? state.secretWord : undefined,
      };

      return clientState;
    },
  },
};

export default wordleReactGame;
