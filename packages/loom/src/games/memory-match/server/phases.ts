import type { IconKey, Player } from "../../../sdk";
import { createGameFactories, getElapsedSeconds } from "../../../sdk";
import type { MemoryMatchAction, MemoryMatchState, TileData } from "../state";

const SYMBOLS: IconKey[] = ["star", "target", "fire", "gem", "sun", "lightning", "balloon", "leaf"];

const { phase, action } = createGameFactories<MemoryMatchState, MemoryMatchAction>();

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId) {
      return state.tiles
        .map((t, i) => ({ tile: t, position: i }))
        .filter(({ tile }) => !tile.matched && !state.flippedIds.includes(tile.id))
        .map(({ tile, position }) =>
          action({
            name: "flip",
            label: `Reveal tile ${position + 1}`,
            data: tile.id,
          }),
        );
    },

    async onEnter(services, state) {
      const tiles: TileData[] = [];
      for (let i = 0; i < state.totalPairs; i++) {
        tiles.push({ id: `t${i * 2}`, symbol: SYMBOLS[i], matched: false });
        tiles.push({ id: `t${i * 2 + 1}`, symbol: SYMBOLS[i], matched: false });
      }
      state.tiles = await services.random.shuffle(tiles);
      state.timerStartedAt = Date.now();
      return { state };
    },

    async onAction(services, state, _playerId, action) {
      if (action.name !== "flip") return { state };

      const tileId = action.data;
      const tile = state.tiles.find((t: TileData) => t.id === tileId);
      if (!tile || tile.matched || state.flippedIds.includes(tileId)) return { state };

      if (state.flippedIds.length === 2) {
        state.flippedIds = [];
      }

      state.flippedIds.push(tileId);
      const position = state.tiles.findIndex((t: TileData) => t.id === tileId) + 1;
      await services.events.log(`Flipped tile ${position} (${tileId}) → ${tile.symbol}`);

      if (state.flippedIds.length === 2) {
        state.moves++;
        const tile1 = state.tiles.find((t: TileData) => t.id === state.flippedIds[0])!;
        const tile2 = state.tiles.find((t: TileData) => t.id === state.flippedIds[1])!;

        if (tile1.symbol === tile2.symbol) {
          tile1.matched = true;
          tile2.matched = true;
          state.matchedPairs++;
          state.flippedIds = [];

          await services.events.log(`Match found: ${tile1.symbol}`);
          await services.events.playSound("chime");

          if (state.matchedPairs === state.totalPairs) {
            const timeSeconds = getElapsedSeconds(state.timerStartedAt);
            await services.events.playSound("win-fanfare");
            return {
              state,
              complete: true,
              results: state.players.map((p: Player) => ({
                playerId: p.id,
                outcome: "complete" as const,
                score: state.moves,
                timeSeconds,
              })),
            };
          }
        } else {
          await services.events.log(`No match: ${tile1.symbol} vs ${tile2.symbol}`);
          await services.events.playSound("buzz");
        }
      }

      return { state };
    },
  }),
};
