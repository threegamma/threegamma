import type { Game } from "../../sdk";
import { Prefabs } from "../../sdk";
import { countPieces } from "./server/helpers";
import { phases } from "./server/phases";
import type { OthelloAction, OthelloClientState } from "./state";
import { OthelloState } from "./state";

export type { OthelloClientState };
export { OthelloState };

export const othelloReactGame: Game<OthelloState, OthelloAction> = {
  manifest: {
    name: "Othello",
    minPlayers: 2,
    maxPlayers: 2,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: {
      overview: "Classic board game of strategic piece placement, also known as Reversi.",
      goal: "Have the most pieces on the board when no more moves can be made.",
      gameplay: [
        "Place a piece to sandwich opponent pieces along rows, columns, or diagonals.",
        "Sandwiched pieces flip to your color.",
        "If you have no valid moves, your turn is skipped.",
      ],
      end: "Game ends when neither player can move or the board is full.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_BOARD, Prefabs.SOUNDS_GAME_END],
    },
  },
  runtime: {
    phases,
    initialPhase: "playing",
    setup: async (_services, players) => {
      const state = new OthelloState();
      state.players = players;
      return state;
    },
    onResign: async (_services, state, playerId) => {
      const opponentId = state.players.find((p) => p.id !== playerId)?.id ?? playerId;
      return {
        state,
        results: [
          { playerId, outcome: "quit" as const },
          { playerId: opponentId, outcome: "win" as const },
        ],
      };
    },
    clientState: (state) => {
      const scores = countPieces(state.board);

      return {
        board: state.board,
        currentPlayerIndex: state.currentPlayerIndex,
        scores,
        players: state.players.map((p) => ({ playerId: p.id, username: p.username })),
        lastMoveIndex: state.lastMoveIndex,
        gameOver: state.consecutivePasses >= 2 || !state.board.includes(null),
      } satisfies OthelloClientState;
    },
  },
};

export default othelloReactGame;
