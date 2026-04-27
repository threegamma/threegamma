import * as fs from "node:fs";
import * as path from "node:path";
import * as url from "node:url";

/**
 * Fallback content provider for daily seeded games.
 *
 * When a daily game has no content in the database, this loads from data.json
 * in the game's source directory. The date key is used to deterministically
 * select content: daysSinceEpoch % items.length.
 *
 * This is invisible to the Loom SDK - it's purely a runtime implementation detail.
 */
export interface DailyContentFallback {
  get<T = unknown>(contentType: string, dateKey: string): T | null;
  /** Get all items for a content type (for static/non-daily content) */
  getAll<T = unknown>(contentType: string): T | null;
  /** List all items for a content type as key/value pairs */
  list<T = unknown>(contentType: string): Array<{ key: string | null; value: T }>;
}

/**
 * Data structure for data.json files.
 * Keys are content types, values are arrays of content items.
 *
 * Example:
 * {
 *   "survey": [
 *     { "question": "...", "answers": [...] },
 *     { "question": "...", "answers": [...] }
 *   ]
 * }
 */
type DataJson = Record<string, unknown[]>;

/**
 * Create a daily content fallback for a seeded game.
 *
 * @param gameSlug - The game slug (e.g., "reddit-says" or "loom-reddit-says")
 * @returns Fallback provider, or undefined if no data.json exists
 */
export function createDailyContentFallback(gameSlug: string): DailyContentFallback | undefined {
  const dataJson = loadDataJson(gameSlug);
  if (!dataJson) {
    return undefined;
  }

  return {
    get<T = unknown>(contentType: string, dateKey: string): T | null {
      const items = dataJson[contentType];
      if (!items || items.length === 0) {
        return null;
      }

      // Parse date and calculate index
      const index = dateKeyToIndex(dateKey, items.length);
      return items[index] as T;
    },

    getAll<T = unknown>(contentType: string): T | null {
      const items = dataJson[contentType];
      if (!items) {
        return null;
      }
      return items as T;
    },

    list<T = unknown>(contentType: string): Array<{ key: string | null; value: T }> {
      const items = dataJson[contentType];
      if (!items || items.length === 0) {
        return [];
      }
      return items.map((item, i) => ({ key: String(i), value: item as T }));
    },
  };
}

/**
 * Load data.json from a game's source directory.
 */
function loadDataJson(gameSlug: string): DataJson | null {
  const normalizedSlug = gameSlug.startsWith("loom-") ? gameSlug.slice(5) : gameSlug;
  const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
  const gamesDir = path.join(__dirname, "..", "..", "games");

  const dataPath = path.join(gamesDir, normalizedSlug, "data.json");
  if (!fs.existsSync(dataPath)) return null;

  const content = fs.readFileSync(dataPath, "utf-8");
  return JSON.parse(content) as DataJson;
}

/**
 * Convert a date key (YYYY-MM-DD) to an index into the content array.
 * Uses days since epoch for deterministic, cycling selection.
 */
function dateKeyToIndex(dateKey: string, arrayLength: number): number {
  const date = new Date(dateKey);
  const daysSinceEpoch = Math.floor(date.getTime() / (1000 * 60 * 60 * 24));
  return Math.abs(daysSinceEpoch) % arrayLength;
}
