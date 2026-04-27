import type { AvailableAction } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { GridSize, JigsawAction, JigsawState, PuzzleOption } from "../state";
import { GRID_SIZES } from "../state";
import { createShuffledPieces, isPuzzleSolved, performGroupSwap } from "./helpers";

const { phase, action } = createGameFactories<JigsawState, JigsawAction>();

export const phases = {
  playing: phase({
    async onEnter(services, state) {
      if (!state.dailySeed) {
        state.dailySeed = await services.date.today();
        const items = await services.content.list<PuzzleOption>("puzzles");
        state.puzzleOptions = items.map((i) => i.value);

        const allSeeds = [state.dailySeed, ...state.puzzleOptions.map((p) => p.seed)];
        for (const seed of allSeeds) {
          state.thumbnailUrls[seed] = await services.images.getPhoto({
            seed,
            width: 120,
            height: 120,
          });
        }
      }
      return { state };
    },

    async getActions(_services, state, _playerId) {
      if (!state.hasStarted) {
        const allPuzzles: PuzzleOption[] = [
          { seed: state.dailySeed, name: "Daily Puzzle" },
          ...state.puzzleOptions,
        ];
        return allPuzzles.flatMap((p) =>
          GRID_SIZES.map((size) =>
            action({
              name: "start_game",
              label: `${p.name} (${size}×${size})`,
              data: { seed: p.seed, name: p.name, gridSize: size },
            }),
          ),
        );
      }

      const total = state.gridSize * state.gridSize;
      const actions: AvailableAction<JigsawAction>[] = [];

      for (let from = 0; from < total; from++) {
        for (let to = from + 1; to < total; to++) {
          actions.push(
            action({
              name: "swap",
              label: `Swap ${from}↔${to}`,
              data: { fromIndex: from, toIndex: to },
            }),
          );
        }
      }

      return actions;
    },

    async onAction(services, state, playerId, action) {
      if (action.name === "start_game") {
        const { seed, name, gridSize } = action.data as {
          seed: string;
          name: string;
          gridSize: GridSize;
        };
        if (!GRID_SIZES.includes(gridSize)) return { state };

        state.imageUrl = await services.images.getPhoto({ seed, width: 600, height: 600 });
        state.puzzleTitle = name;
        state.gridSize = gridSize;
        state.pieces = createShuffledPieces(gridSize);
        state.hasStarted = true;
        state.timerStartedAt = await services.date.now();
        return { state };
      }

      if (action.name === "swap") {
        const { fromIndex, toIndex } = action.data;
        if (fromIndex === toIndex) return { state };

        const success = performGroupSwap(state.pieces, state.gridSize, fromIndex, toIndex);
        if (!success) return { state };

        state.moves++;
        await services.events.playSound("piece-move");

        if (isPuzzleSolved(state.pieces)) {
          await services.events.playSound("win-fanfare");
          await services.events.toast({ message: "Puzzle Complete!", type: "success" });
          return {
            state,
            complete: true,
            results: [{ playerId, outcome: "complete", score: state.moves }],
          };
        }

        return { state };
      }

      return { state };
    },
  }),
};
