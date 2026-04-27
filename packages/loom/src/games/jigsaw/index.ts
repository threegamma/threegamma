import type { Game } from "../../sdk";
import { getElapsedSeconds, Prefabs, z } from "../../sdk";
import { computeConnectedGroups, computeJoinedEdges, isPuzzleSolved } from "./server/helpers";
import { phases } from "./server/phases";
import type { JigsawAction, JigsawClientState } from "./state";
import { JigsawState } from "./state";

export type { JigsawClientState };
export { JigsawState };

const puzzleOptionSchema = z.object({
  seed: z.string(),
  name: z.string(),
});

export const jigsawGame: Game<JigsawState, JigsawAction, JigsawClientState> = {
  manifest: {
    name: "Daily Jigsaw",
    minPlayers: 1,
    maxPlayers: 1,
    playStyle: "daily",
    leaderboardMode: "low_score",
    description: {
      overview: "Pick a puzzle image, then reassemble it by swapping pieces on the board.",
      goal: "Complete the puzzle in as few moves as possible.",
      gameplay: [
        "Choose a puzzle and difficulty, then start the game.",
        "Drag a piece onto another to swap their positions.",
        "Connected pieces move together as a group.",
        "Match all pieces to their original positions to complete the image!",
      ],
      end: "The puzzle is complete when all pieces are in their original positions.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_BOARD, Prefabs.SOUNDS_GAME_END],
    },
    content: {
      puzzles: {
        description: "Pre-selected puzzle options with image seeds and display names",
        schema: puzzleOptionSchema,
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    setup: async (_services, players) => {
      const state = new JigsawState();
      state.players = players;
      return state;
    },

    onResign: async (_services, state) => {
      const timeSeconds = getElapsedSeconds(state.timerStartedAt);
      return {
        state,
        results: state.players.map((p) => ({
          playerId: p.id,
          outcome: "quit" as const,
          score: state.moves || 0,
          timeSeconds,
        })),
      };
    },

    clientState: (state, _viewerId, _isComplete) => {
      const joinedEdges = state.hasStarted ? computeJoinedEdges(state.pieces, state.gridSize) : [];
      const isSolved = state.hasStarted ? isPuzzleSolved(state.pieces) : false;
      const connectedGroups = state.hasStarted
        ? computeConnectedGroups(state.pieces, state.gridSize)
        : [];

      return {
        gridSize: state.gridSize,
        pieces: state.pieces,
        imageUrl: state.imageUrl,
        puzzleTitle: state.puzzleTitle,
        moves: state.moves,
        timerStartedAt: state.timerStartedAt,
        hasStarted: state.hasStarted,
        joinedEdges,
        isSolved,
        connectedGroups,
        puzzleOptions: state.puzzleOptions,
        dailySeed: state.dailySeed,
        thumbnailUrls: state.thumbnailUrls,
      } satisfies JigsawClientState;
    },
  },
};

export default jigsawGame;
