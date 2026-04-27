import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { CandyCrushAction, CandyCrushClientState } from "./state";
import { CandyCrushState } from "./state";

export type { CandyCrushClientState };
export { CandyCrushState };

export const candyCrushGame: Game<CandyCrushState, CandyCrushAction> = {
  manifest: {
    name: "Candy Crush",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "A match-3 puzzle game",
      goal: "Swap adjacent candies to match 3 or more in a row. Chain combos for bonus points!",
      gameplay: [
        "Drag a candy onto an adjacent candy to swap them.",
        "Match 3 or more of the same candy in a row or column to clear them.",
        "Cleared candies are replaced — chain reactions score combo bonuses.",
      ],
      end: "Game ends after 30 moves. Aim for the highest score!",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    async setup(_services, players) {
      const state = new CandyCrushState();
      state.players = players;
      return state;
    },

    onResign: async (_services, state) => ({
      state,
      results: state.players.map((p) => ({
        playerId: p.id,
        outcome: "quit" as const,
        score: state.moves > 0 ? state.score : 0,
      })),
    }),

    clientState: (state, _viewerId, _isComplete): CandyCrushClientState => ({
      gridSize: state.gridSize,
      cells: state.cells,
      score: state.score,
      moves: state.moves,
      maxMoves: state.maxMoves,
      cascade: state.cascade,
      swappedIds: state.swappedIds,
    }),
  },
};

export default candyCrushGame;
