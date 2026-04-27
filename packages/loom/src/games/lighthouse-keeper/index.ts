import { type Game, type Player, Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import type { LighthouseKeeperAction, LKClientState } from "./state";
import { LighthouseKeeperReactState } from "./state";

export type { LKClientState } from "./state";
export { LighthouseKeeperReactState } from "./state";

export const lighthouseKeeperReactGame: Game<
  LighthouseKeeperReactState,
  LighthouseKeeperAction,
  LKClientState
> = {
  manifest: {
    name: "Lighthouse Keeper",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Guide a beam of light from the lighthouse to a ship lost in the fog.",
      goal: "Place and rotate mirrors to redirect the light beam until it reaches the ship.",
      gameplay: [
        "Tap empty cells to place a mirror (╱).",
        "Tap a mirror to rotate it (╱ → ╲).",
        "Tap a rotated mirror to remove it.",
        "The beam reflects 90° off mirrors.",
      ],
      end: "Complete all puzzles to finish the game.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_BOARD, Prefabs.SOUNDS_GAME_END],
    },
    content: {
      puzzle: {
        description:
          "A mirror-routing puzzle level with lighthouse position, ship target, obstacles, fixed mirrors, and par score",
        schema: z.object({
          level: z.number(),
          name: z.string(),
          lighthouse: z.object({ row: z.number(), col: z.number(), direction: z.string() }),
          ship: z.object({ row: z.number(), col: z.number() }),
          rocks: z.array(z.object({ row: z.number(), col: z.number() })),
          fixedMirrors: z.array(
            z.object({ row: z.number(), col: z.number(), orientation: z.string() }),
          ),
          par: z.number(),
        }),
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "init",

    onResign: async (services, state, _playerId) => {
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit", score: state.totalMoves }],
      };
    },

    async setup(_services, players: Player[]) {
      const state = new LighthouseKeeperReactState();
      state.players = players;
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const puzzle = state.puzzles[state.currentLevel - 1];

      const clientState: LKClientState = {
        currentLevel: state.currentLevel,
        totalLevels: state.puzzles.length,
        levelName: puzzle?.name ?? "",
        gridSize: state.gridSize,
        lighthouseRow: state.lighthouseRow,
        lighthouseCol: state.lighthouseCol,
        beamDirection: state.beamDirection,
        shipRow: state.shipRow,
        shipCol: state.shipCol,
        rocks: state.rocks,
        fixedMirrors: state.fixedMirrors ?? [],
        mirrors: state.mirrors,
        moves: state.moves,
        par: puzzle?.par ?? 0,
        solved: state.solved,
        allComplete: state.currentLevel > state.puzzles.length,
      };
      return clientState;
    },
  },
};
