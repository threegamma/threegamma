import { createGameFactories } from "../../../sdk";
import type { CandyCrushAction, CandyCrushState } from "../state";
import {
  areAdjacent,
  buildGridMap,
  generateBoard,
  hasValidMoves,
  resolveCascade,
  swapCells,
  wouldCreateMatch,
} from "./helpers";

const { phase, action, helper } = createGameFactories<CandyCrushState, CandyCrushAction>();

export const phases = {
  playing: phase({
    async onEnter(services, state) {
      await generateBoard(services, state);
      return { state };
    },

    async getActions(_services, state, _playerId) {
      const grid = buildGridMap(state.cells);
      const actions = [];

      for (const cell of state.cells) {
        const right = grid.get(`${cell.row},${cell.col + 1}`);
        if (right && wouldCreateMatch(state.cells, state.gridSize, cell.id, right.id)) {
          actions.push(
            action({
              name: "swap",
              label: `Swap (${cell.row},${cell.col})↔(${right.row},${right.col})`,
              data: { fromId: cell.id, toId: right.id },
            }),
          );
        }
        const below = grid.get(`${cell.row + 1},${cell.col}`);
        if (below && wouldCreateMatch(state.cells, state.gridSize, cell.id, below.id)) {
          actions.push(
            action({
              name: "swap",
              label: `Swap (${cell.row},${cell.col})↔(${below.row},${below.col})`,
              data: { fromId: cell.id, toId: below.id },
            }),
          );
        }
      }

      return actions;
    },

    async onAction(services, state, playerId, action) {
      state.cascade = null;
      state.swappedIds = null;

      if (action.name === "swap") {
        const { fromId, toId } = action.data;
        const from = state.cells.find((c) => c.id === fromId);
        const to = state.cells.find((c) => c.id === toId);
        if (!from || !to || !areAdjacent(from, to)) return { state };

        if (!wouldCreateMatch(state.cells, state.gridSize, fromId, toId)) {
          await services.events.toast({ message: "No match!", type: "error" });
          return { state };
        }

        return executeSwap(services, state, playerId, fromId, toId);
      }

      return { state };
    },
  }),
};

const executeSwap = helper(async (services, state, playerId: number, idA: string, idB: string) => {
  swapCells(state.cells, idA, idB);
  state.moves++;
  state.swappedIds = [idA, idB];
  state.cascade = await resolveCascade(services, state);

  if (state.cascade.length > 1) {
    const totalCombo = state.cascade[state.cascade.length - 1].combo;
    await services.events.toast({ message: `${totalCombo}x Combo!`, type: "success" });
  }

  await services.events.playSound("chime");

  if (state.moves >= state.maxMoves) {
    await services.events.playSound("win-fanfare");
    return {
      state,
      complete: true,
      results: [{ playerId, outcome: "complete" as const, score: state.score }],
    };
  }

  if (!hasValidMoves(state.cells, state.gridSize)) {
    await generateBoard(services, state);
    state.cascade = null;
    state.swappedIds = null;
    await services.events.toast({ message: "No moves left — reshuffled!", type: "info" });
  }

  return { state };
});
