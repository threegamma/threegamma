import type { Game } from "../../sdk";
import { phases } from "./server/phases";
import type { SevenRulesAction, SevenRulesClientState } from "./state";
import { SevenRulesState } from "./state";

const sevenRulesGame: Game<SevenRulesState, SevenRulesAction, SevenRulesClientState> = {
  manifest: {
    name: "Seven Rules",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    description: {
      overview:
        "A word puzzle where you must find a word that satisfies seven random requirements.",
      goal: "Find a valid English word that passes all seven tests.",
      gameplay: [
        "Each puzzle generates seven unique word requirements",
        "Guess words to see which rules you're satisfying",
        "Faster times and fewer guesses earn higher scores",
      ],
      end: "The game ends when you find a word that satisfies all seven requirements.",
    },
  },
  runtime: {
    phases,
    initialPhase: "playing",
    setup: async (_services, players) => {
      const state = new SevenRulesState();
      state.players = players;
      return state;
    },
    clientState: (state, _viewerId, _isComplete): SevenRulesClientState => ({
      requirements: state.requirements,
      timerStartedAt: state.timerStartedAt,
      timerEndedAt: state.timerEndedAt,
      solved: state.solved,
      winningWord: state.winningWord,
    }),
  },
};

export default sevenRulesGame;
