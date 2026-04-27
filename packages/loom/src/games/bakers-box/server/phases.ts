import type { PhaseResult } from "../../../sdk";
import { createGameFactories, getElapsedSeconds } from "../../../sdk";
import type { BakersBoxAction, BakersBoxState } from "../state";
import { calculateBoxSum, getBoxCells } from "./helpers";

const { phase, action } = createGameFactories<BakersBoxState, BakersBoxAction>();

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId) {
      const width = state.grid[0].length;
      const height = state.grid.length;
      return [
        action({
          name: "shipBox",
          label: "Ship a box summing to 12",
          description:
            "Select a rectangular region by specifying top-left (startX, startY) and bottom-right (endX, endY) corners. " +
            "The grid is 0-indexed where grid[y][x] gives the cell value. " +
            "All numbers in the selected rectangle must sum to exactly 12.",
          input: {
            startX: { type: "number", min: 0, max: width - 1 },
            startY: { type: "number", min: 0, max: height - 1 },
            endX: { type: "number", min: 0, max: width - 1 },
            endY: { type: "number", min: 0, max: height - 1 },
          },
        }),
        action({ name: "endGame", label: "End Game" }),
      ];
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<BakersBoxState>> {
      if (state.timerStartedAt) {
        const now = await services.date.now();
        const elapsed = getElapsedSeconds(state.timerStartedAt, now);
        if (elapsed >= state.timerDurationSeconds) {
          await services.events.playSound("lose-sound");
          return {
            state,
            complete: true,
            results: [{ playerId, outcome: "complete", score: state.score }],
          };
        }
      }

      if (action.name === "shipBox") {
        if (!action.data) return { state };
        const { startX, startY, endX, endY } = action.data;

        const cells = getBoxCells(startX, startY, endX, endY);
        const sum = calculateBoxSum(cells, state.grid);

        if (sum === 12) {
          for (const { x, y } of cells) {
            state.grid[y][x] = null;
          }
          state.score += 12;
          state.boxesShipped += 1;

          await services.events.playSound("tile-place");
          if (state.grid.every((row) => row.every((cell) => cell === null))) {
            await services.events.toast({
              message: "🎉 Perfect Clear!",
              type: "success",
            });
            await services.events.playSound("win-fanfare");
            return {
              state,
              complete: true,
              results: [{ playerId, outcome: "win", score: state.score }],
            };
          }
        } else {
          await services.events.playSound("buzz");
        }

        return { state };
      }

      if (action.name === "endGame") {
        await services.events.playSound("lose-sound");
        return {
          state,
          complete: true,
          results: [{ playerId, outcome: "complete", score: state.score }],
        };
      }

      throw new Error(`Unknown action: ${(action as BakersBoxAction).name}`);
    },
  }),
};
