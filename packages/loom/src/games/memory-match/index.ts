import type { Game } from "../../sdk";
import { getElapsedSeconds, Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { MemoryClientState, MemoryMatchAction } from "./state";
import { MemoryMatchState } from "./state";

export type { MemoryClientState };
export { MemoryMatchState };

export const memoryMatchReactGame: Game<MemoryMatchState, MemoryMatchAction> = {
  manifest: {
    name: "Memory Match",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "low_score",
    playStyle: "standard",
    description: {
      overview: "Find all matching pairs",
      goal: "Flip tiles to find matching pairs. Remember where each symbol is! Fewest moves wins.",
      gameplay: [
        "Flip tiles to find matching pairs.",
        "Remember where each symbol is!",
        "Fewest moves wins.",
      ],
      end: "Game ends when all pairs are found.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ, Prefabs.SOUNDS_GAME_END],
    },
  },
  runtime: {
    phases,
    initialPhase: "playing",
    setup: async (_services, players) => {
      const state = new MemoryMatchState();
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
          score: state.moves,
          timeSeconds,
        })),
      };
    },
    clientState: (state, _viewerId, isComplete) => {
      const clientTiles = state.tiles.map((tile) => ({
        id: tile.id,
        symbol:
          tile.matched || state.flippedIds.includes(tile.id) || isComplete ? tile.symbol : null,
        matched: tile.matched,
        flipped: state.flippedIds.includes(tile.id),
      }));

      return {
        tiles: clientTiles,
        moves: state.moves,
        matchedPairs: state.matchedPairs,
        totalPairs: state.totalPairs,
        timerStartedAt: state.timerStartedAt,
      } satisfies MemoryClientState;
    },
  },
};

export default memoryMatchReactGame;
