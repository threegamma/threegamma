import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { evaluate } from "./server/helpers";
import { phases } from "./server/phases";
import type { MathAction, MathClientState, Operator } from "./state";
import { MathState, TARGET } from "./state";

const game: Game<MathState, MathAction, MathClientState> = {
  manifest: {
    name: "67",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Insert operators between numbers to make the result equal 67.",
      goal: "Find the right combination of +, -, ×, and ÷ to reach exactly 67.",
      gameplay: [
        "Tap between numbers to cycle through operators.",
        "Expressions are evaluated top-to-bottom (no order of operations).",
        "Submit when you think you've got it!",
      ],
      end: "Solve the puzzle with as few attempts as possible.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    setup: async (_services, players) => {
      const state = new MathState();
      state.players = players;
      return state;
    },

    clientState: (state, _viewerId, isComplete) => {
      const allFilled = state.operators.every((op) => op !== null);
      const currentResult = allFilled
        ? evaluate(state.numbers, state.operators as Operator[])
        : null;

      return {
        numbers: state.numbers,
        operators: state.operators,
        target: TARGET,
        currentResult,
        solved: state.solved,
        gaveUp: state.gaveUp,
        // Only reveal solution when game is complete (gave up)
        solution: isComplete && state.gaveUp ? state.solution : undefined,
        attempts: state.attempts,
        timerStartedAt: state.timerStartedAt,
        timerEndedAt: state.timerEndedAt,
      };
    },

    onResign: async (_services, state, playerId) => {
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit" as const, score: 0 }],
      };
    },
  },
};

export default game;
