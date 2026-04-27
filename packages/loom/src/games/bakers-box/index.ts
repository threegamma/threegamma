import type { Game, Player } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { BakersBoxAction, BakersBoxClientState } from "./state";
import { BakersBoxState } from "./state";

export type { BakersBoxClientState } from "./state";
export { BakersBoxState } from "./state";

export const bakersBoxReactGame: Game<BakersBoxState, BakersBoxAction> = {
  manifest: {
    name: "Baker's Box",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Sort through piles of donuts and group them into neat boxes of 12 for shipping!",
      goal: "Select rectangular regions where the numbers sum to exactly 12.",
      gameplay: [
        "Drag across cells to select a rectangular box.",
        "If the numbers in the box add up to 12, you ship it and score 12 points!",
        "If not, the selection clears — try again!",
        "You have 4 minutes to ship as many boxes as possible.",
      ],
      end: "Game ends when time runs out. Highest score wins!",
    },
    assets: {
      sets: [Prefabs.SOUNDS_BOARD, Prefabs.SOUNDS_GAME_END, Prefabs.SOUNDS_QUIZ],
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    async setup(services, players: Player[]) {
      const state = new BakersBoxState();
      state.players = players;

      // Weighted distribution: lower numbers appear more often
      // 1 has weight 11, 2 has weight 10, ..., 11 has weight 1
      const weightedNumbers: number[] = [];
      for (let num = 1; num <= 11; num++) {
        for (let w = 0; w < 12 - num; w++) {
          weightedNumbers.push(num);
        }
      }

      const width = 8;
      const height = 10;
      for (let y = 0; y < height; y++) {
        const row: number[] = [];
        for (let x = 0; x < width; x++) {
          const index = await services.random.randomInt(0, weightedNumbers.length - 1);
          row.push(weightedNumbers[index]);
        }
        state.grid.push(row);
      }

      state.timerStartedAt = await services.date.now();
      return state;
    },

    clientState(state, _viewerId, _isComplete) {
      const clientState: BakersBoxClientState = {
        grid: state.grid,
        timerStartedAt: state.timerStartedAt,
        timerDurationSeconds: state.timerDurationSeconds,
        score: state.score,
        boxesShipped: state.boxesShipped,
      };
      return clientState;
    },

    async onResign(services, state, playerId) {
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit", score: state.score }],
      };
    },
  },
};

export default bakersBoxReactGame;
