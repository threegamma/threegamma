import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { MastermindAction, MastermindClientState } from "./state";
import { MastermindState } from "./state";

export type { MastermindClientState } from "./state";
export { MastermindState } from "./state";

export const mastermindGame: Game<MastermindState, MastermindAction, MastermindClientState> = {
  manifest: {
    name: "Mastermind",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "low_score",
    playStyle: "standard",
    description: {
      overview: "Crack the secret color code in 10 guesses or fewer.",
      goal: "Deduce the exact sequence of 4 colors using feedback pegs.",
      gameplay: [
        "Build a guess by tapping colors, then submit.",
        "Black pegs mean right color in the right position.",
        "White pegs mean right color but wrong position.",
        "Use the feedback to narrow down the code.",
      ],
      end: "Win by guessing the exact code, or lose after 10 attempts.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "guessing",

    setup: async (_services, players) => {
      const state = new MastermindState();
      state.players = players;
      return state;
    },

    clientState: (state, _viewerId, isComplete) => ({
      guesses: state.guesses,
      maxGuesses: state.maxGuesses,
      guessesRemaining: state.maxGuesses - state.guesses.length,
      gameOver: state.gameOver,
      won: state.won,
      secretCode: isComplete ? state.secretCode : undefined,
      timerStartedAt: state.timerStartedAt,
      timerEndedAt: state.timerEndedAt,
    }),

    onResign: async (services, state, playerId) => {
      state.timerEndedAt = await services.date.now();
      await services.events.toast({
        message: `The code was ${state.secretCode.join(", ")}`,
        type: "info",
      });
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit" }],
      };
    },
  },
};

export default mastermindGame;
