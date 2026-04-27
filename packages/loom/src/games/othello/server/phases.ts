import { createGameFactories } from "../../../sdk";
import type { OthelloAction, OthelloState } from "../state";
import { countPieces, getValidMoves, placePiece, setupInitialBoard } from "./helpers";

const { phase, action } = createGameFactories<OthelloState, OthelloAction>();

export const phases = {
  playing: phase({
    async getActions(_services, state, playerId) {
      const playerIndex = state.players.findIndex((p) => p.id === playerId);
      if (playerIndex !== state.currentPlayerIndex) return [];
      const moves = getValidMoves(state.board, playerIndex);
      return moves.map((cellIndex) =>
        action({
          name: "place",
          label: `Place at ${cellIndex}`,
          data: cellIndex,
        }),
      );
    },

    async onEnter(_services, state) {
      setupInitialBoard(state.board);
      return { state };
    },

    async onAction(services, state, playerId, action) {
      if (action.name !== "place") return { state };

      const playerIndex = state.players.findIndex((p) => p.id === playerId);
      if (playerIndex !== state.currentPlayerIndex) return { state };

      const cellIndex = action.data;
      const validMoves = getValidMoves(state.board, playerIndex);
      if (!validMoves.includes(cellIndex)) return { state };

      const flipped = placePiece(state.board, cellIndex, playerIndex);
      state.lastMoveIndex = cellIndex;
      state.consecutivePasses = 0;

      await services.events.log(`P${playerId} placed at ${cellIndex}, flipped ${flipped.length}`);
      await services.events.playSound("tile-place");
      if (flipped.length >= 3) {
        await services.events.toast({ message: `${flipped.length} flipped!`, type: "success" });
      }

      const nextPlayerIndex = 1 - playerIndex;
      const nextMoves = getValidMoves(state.board, nextPlayerIndex);

      if (nextMoves.length > 0) {
        state.currentPlayerIndex = nextPlayerIndex;
      } else {
        state.consecutivePasses++;
        const currentMoves = getValidMoves(state.board, playerIndex);

        if (currentMoves.length === 0) {
          state.consecutivePasses++;
        } else {
          const skippedPlayer = state.players[nextPlayerIndex];
          await services.events.toast({
            message: `${skippedPlayer.username} has no moves — skipped`,
            type: "info",
          });
        }
      }

      if (state.consecutivePasses >= 2 || !state.board.includes(null)) {
        const [dark, light] = countPieces(state.board);
        const p0 = state.players[0];
        const p1 = state.players[1];

        await services.events.playSound("win-fanfare");
        return {
          state,
          complete: true,
          results: [
            {
              playerId: p0.id,
              outcome: dark > light ? "win" : dark < light ? "loss" : "draw",
              score: dark,
            },
            {
              playerId: p1.id,
              outcome: light > dark ? "win" : light < dark ? "loss" : "draw",
              score: light,
            },
          ],
        };
      }

      return { state };
    },
  }),
};
