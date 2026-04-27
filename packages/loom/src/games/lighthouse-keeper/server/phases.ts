import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { Mirror } from "../helpers";
import { canPlaceMirror, traceBeam } from "../helpers";
import type {
  LighthouseKeeperAction,
  LighthouseKeeperReactState,
  LKSaveData,
  PuzzleDef,
} from "../state";

function loadPuzzle(state: LighthouseKeeperReactState) {
  const puzzle = state.puzzles[state.currentLevel - 1];

  state.lighthouseRow = puzzle.lighthouse.row;
  state.lighthouseCol = puzzle.lighthouse.col;
  state.beamDirection = puzzle.lighthouse.direction;
  state.shipRow = puzzle.ship.row;
  state.shipCol = puzzle.ship.col;
  state.rocks = puzzle.rocks;
  state.fixedMirrors = puzzle.fixedMirrors;
  state.mirrors = [];
  state.mirrorCounter = 0;
  state.solved = false;
  state.moves = 0;
}

const { phase, action, helper } = createGameFactories<
  LighthouseKeeperReactState,
  LighthouseKeeperAction
>();

export const phases = {
  init: phase({
    async getActions(
      _services,
      _state,
      _playerId,
    ): Promise<AvailableAction<LighthouseKeeperAction>[]> {
      return [];
    },

    async onEnter(services, state): Promise<PhaseResult<LighthouseKeeperReactState>> {
      const items = await services.content.list<PuzzleDef>("puzzle");
      state.puzzles = items.map((item) => item.value).sort((a, b) => a.level - b.level);

      const save = await services.playerContent.get<LKSaveData>("progress");
      if (save) {
        state.currentLevel = Math.min(save.currentLevel, state.puzzles.length);
        state.totalMoves = save.totalMoves;
      }

      loadPuzzle(state);

      return { state, reset: "playing" };
    },
  }),

  playing: phase({
    async getActions(
      _services,
      state,
      _playerId,
    ): Promise<AvailableAction<LighthouseKeeperAction>[]> {
      const actions: AvailableAction<LighthouseKeeperAction>[] = [];

      if (!state.solved) {
        for (let row = 0; row < state.gridSize; row++) {
          for (let col = 0; col < state.gridSize; col++) {
            if (canPlaceMirror(state, row, col)) {
              actions.push(
                action({
                  name: "place",
                  label: `Place mirror at (${row},${col})`,
                  data: `cell-${row}-${col}`,
                }),
              );
            }
          }
        }
        for (const mirror of state.mirrors) {
          actions.push(
            action({
              name: "rotate",
              label: `Rotate/remove mirror at (${mirror.row},${mirror.col})`,
              data: mirror.id,
            }),
          );
        }
      }

      if (state.solved && state.currentLevel < state.puzzles.length) {
        actions.push(action({ name: "nextLevel", label: "Next Level" }));
      }

      return actions;
    },

    async onAction(
      services,
      state,
      playerId,
      action,
    ): Promise<PhaseResult<LighthouseKeeperReactState>> {
      if (action.name === "place") {
        const pos = parseCellId(action.data);
        if (!pos) throw new Error("Invalid cell ID");
        if (!canPlaceMirror(state, pos.row, pos.col)) return { state };
        if (state.fixedMirrors.some((m) => m.row === pos.row && m.col === pos.col))
          return { state };

        state.mirrorCounter++;
        const mirror: Mirror = {
          id: `mirror-${state.mirrorCounter}`,
          row: pos.row,
          col: pos.col,
          orientation: "/",
        };
        state.mirrors.push(mirror);
        state.moves++;
        state.totalMoves++;
        await services.events.playSound("piece-move");

        return checkSolution(services, state, playerId);
      }

      if (action.name === "rotate") {
        const mirror = state.mirrors.find((m) => m.id === action.data);
        if (!mirror) throw new Error("Mirror not found");

        state.moves++;
        state.totalMoves++;

        if (mirror.orientation === "/") {
          mirror.orientation = "\\";
        } else {
          state.mirrors = state.mirrors.filter((m) => m.id !== action.data);
        }
        await services.events.playSound("piece-move");

        return checkSolution(services, state, playerId);
      }

      if (action.name === "nextLevel") {
        if (!state.solved) throw new Error("Puzzle not solved");

        if (state.currentLevel >= state.puzzles.length) {
          await services.playerContent.set("progress", {
            currentLevel: state.puzzles.length,
            totalMoves: state.totalMoves,
          });
          return {
            state,
            complete: true,
            results: [{ playerId, outcome: "win", score: state.totalMoves }],
          };
        }

        state.currentLevel++;
        await services.playerContent.set("progress", {
          currentLevel: state.currentLevel,
          totalMoves: state.totalMoves,
        });
        loadPuzzle(state);
        return { state };
      }

      throw new Error(`Unknown event: ${(action as LighthouseKeeperAction).name}`);
    },
  }),
};

function parseCellId(cellId: string): { row: number; col: number } | null {
  const match = cellId.match(/^cell-(\d+)-(\d+)$/);
  if (!match) return null;
  return { row: Number.parseInt(match[1], 10), col: Number.parseInt(match[2], 10) };
}

const checkSolution = helper(
  async (services, state, playerId: number): Promise<PhaseResult<LighthouseKeeperReactState>> => {
    const { reachedShip } = traceBeam(state);
    if (!reachedShip || state.solved) return { state };

    state.solved = true;
    await services.events.toast({ message: "Ship illuminated!", type: "success" });
    await services.events.playSound("win-fanfare");

    if (state.currentLevel >= state.puzzles.length) {
      await services.playerContent.set("progress", {
        currentLevel: state.puzzles.length,
        totalMoves: state.totalMoves,
      });
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "win", score: state.totalMoves }],
      };
    }

    return { state };
  },
);
