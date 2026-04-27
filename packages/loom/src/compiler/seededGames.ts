import type { Game, GameAction, GameState } from "../sdk";

/**
 * Loader function type for seeded games.
 * Uses dynamic import to avoid loading all games at startup.
 */
type SeededGameLoader = () => Promise<Game<GameState, GameAction>>;

/**
 * Registry of seeded Loom games.
 *
 * Seeded games are pre-built games included in the loom package.
 * They load faster than dynamic compilation since they're already
 * TypeScript-compiled as part of the package build.
 *
 * Keys are game slugs that match the database `games.slug` column.
 */
export const SEEDED_GAMES: Record<string, SeededGameLoader> = {
  "loom-biggest-ah": async () => {
    const { biggestAHGame } = await import("../games/biggest-ah");
    return biggestAHGame as unknown as Game<GameState, GameAction>;
  },

  "loom-connections": async () => {
    const { connectionsGame } = await import("../games/connections");
    return connectionsGame as unknown as Game<GameState, GameAction>;
  },

  "loom-crazy8s-react": async () => {
    const { crazy8sReactGame } = await import("../games/crazy8s");
    return crazy8sReactGame as unknown as Game<GameState, GameAction>;
  },

  "loom-survey-says-react": async () => {
    const { surveySaysReactGame } = await import("../games/survey-says");
    return surveySaysReactGame as unknown as Game<GameState, GameAction>;
  },

  "loom-tactics-arena-react": async () => {
    const { tacticsArenaReactGame } = await import("../games/tactics-arena");
    return tacticsArenaReactGame as unknown as Game<GameState, GameAction>;
  },

  "loom-reddit-says": async () => {
    const { redditSaysReactGame } = await import("../games/reddit-says");
    return redditSaysReactGame as unknown as Game<GameState, GameAction>;
  },

  "loom-knowledge-keepers": async () => {
    const game = await import("../games/knowledge-keepers");
    return game.default as unknown as Game<GameState, GameAction>;
  },

  "loom-building-the-nexus": async () => {
    const game = await import("../games/building-the-nexus");
    return game.default as unknown as Game<GameState, GameAction>;
  },

  "loom-punch-out": async () => {
    const game = await import("../games/punch-out");
    return game.default as unknown as Game<GameState, GameAction>;
  },

  "loom-make-67": async () => {
    const game = await import("../games/make-67");
    return game.default as unknown as Game<GameState, GameAction>;
  },

  "loom-stonk-market": async () => {
    const game = await import("../games/stonk-market");
    return game.default as unknown as Game<GameState, GameAction>;
  },
};

/**
 * Register a new seeded game at runtime.
 * Useful for testing or adding games without modifying this file.
 */
export function registerSeededGame(slug: string, loader: SeededGameLoader): void {
  SEEDED_GAMES[slug] = loader;
}
