import type { ZodType } from "zod";

/**
 * A content item returned by list(). Contains the key (if any) and the typed value.
 */
export interface ContentItem<T = unknown> {
  key: string | null;
  value: T;
}

/**
 * Content service for reading and writing game-level content.
 *
 * Each content row is uniquely identified by its `(contentType, key)` composite key:
 * - `contentType` - the content category (e.g., "monsters", "spells", "puzzles")
 * - `key` - optional instance identifier (date, season, item ID, etc.)
 *
 * Without a `key`, there is exactly one row per `contentType` (singleton).
 * To store multiple items of the same `contentType`, give each a unique `key`.
 *
 * @example Required daily puzzle
 * ```typescript
 * const today = services.date.today();
 * const puzzle = await services.content.require<DailyPuzzle>("puzzle", today);
 * ```
 *
 * @example Singleton content
 * ```typescript
 * const stats = await services.content.get<GameStats>("stats") ?? { totalGames: 0 };
 * stats.totalGames++;
 * await services.content.set("stats", stats);
 * ```
 *
 * @example Keyed collection (question bank, card deck)
 * ```typescript
 * const items = await services.content.list<Question>("questions");
 * const picked = await services.random.shuffle(items.map(i => i.value));
 * ```
 *
 * @example Keyed write
 * ```typescript
 * await services.content.setKeyed("dailySummary", today, { attempts: 42 });
 * ```
 */
export interface ContentService {
  /**
   * Get content by type, optionally with a key for variants.
   * Returns null if content is not found.
   *
   * @param contentType - Content type (e.g., "puzzle", "monsters")
   * @param key - Optional instance key (e.g., "2025-12-20", "winter")
   * @returns The content data or null if not found
   */
  get<T = unknown>(contentType: string, key?: string): Promise<T | null>;

  /**
   * Get required content by type, throwing if not found.
   *
   * @param contentType - Content type (e.g., "puzzle", "monsters")
   * @param key - Optional instance key (e.g., "2025-12-20", "winter")
   * @returns The content data (never null)
   * @throws ContentNotFoundError if content is not found
   */
  require<T = unknown>(contentType: string, key?: string): Promise<T>;

  /**
   * Set singleton content (no key). Creates or updates.
   * @param contentType - Content type (e.g., "stats", "config")
   * @param data - The data to store
   */
  set<T>(contentType: string, data: T): Promise<void>;

  /**
   * Set content with a specific key. Creates or updates.
   * @param contentType - Content type
   * @param key - Instance key
   * @param data - The data to store
   */
  setKeyed<T>(contentType: string, key: string, data: T): Promise<void>;

  /**
   * List all items of a content type.
   * @param contentType - Content type to list
   * @returns Array of items with their keys and typed values
   */
  list<T = unknown>(contentType: string): Promise<ContentItem<T>[]>;

  /**
   * Delete content.
   * @param contentType - Content type to delete
   * @param key - Optional key for keyed content
   * @returns True if content was deleted
   */
  delete(contentType: string, key?: string): Promise<boolean>;
}

/**
 * Player content service for accessing per-player data.
 *
 * Automatically scoped to the current player - no need to pass playerId.
 *
 * @example Load player stats
 * ```typescript
 * const stats = await services.playerContent.get<PlayerStats>("stats");
 * if (stats) {
 *   state.gamesPlayed = stats.gamesPlayed;
 * }
 * ```
 *
 * @example Save player progress
 * ```typescript
 * await services.playerContent.set("stats", {
 *   gamesPlayed: state.gamesPlayed + 1,
 *   highScore: Math.max(state.score, currentHighScore),
 * });
 * ```
 */
export interface PlayerContentService {
  /**
   * Get player content by type, optionally with a key.
   * @param contentType - Content type (e.g., "stats", "preferences")
   * @param key - Optional instance key for variants
   * @returns The content data or null if not found
   */
  get<T = unknown>(contentType: string, key?: string): Promise<T | null>;

  /**
   * Set player content (singleton, no key).
   * @param contentType - Content type (e.g., "stats")
   * @param data - The data to store
   */
  set<T>(contentType: string, data: T): Promise<void>;

  /**
   * Set player content with a specific key.
   * @param contentType - Content type
   * @param key - Instance key
   * @param data - The data to store
   */
  setKeyed<T>(contentType: string, key: string, data: T): Promise<void>;

  /**
   * List all player content of a type.
   * @param contentType - Content type to list
   * @returns Array of items with their keys and typed values
   */
  list<T = unknown>(contentType: string): Promise<ContentItem<T>[]>;

  /**
   * Delete player content.
   * @param contentType - Content type to delete
   * @param key - Optional key for keyed content
   * @returns True if content was deleted
   */
  delete(contentType: string, key?: string): Promise<boolean>;
}

/**
 * A row from the loom_game_content table (used internally by implementations).
 */
export interface ContentRow {
  id: number;
  contentType: string;
  key: string | null;
  content: unknown;
  createdAt: Date;
}

/**
 * Content manifest declaring what content types a game uses.
 * Used for documentation, validation, and agent guidance.
 *
 * @example
 * ```typescript
 * content: {
 *   puzzle: {
 *     description: "Daily puzzle with question and hints",
 *     schema: z.object({
 *       question: z.string(),
 *       answer: z.string(),
 *       hints: z.array(z.string()),
 *     }),
 *   },
 *   monsters: {
 *     description: "Monster definitions with stats",
 *     schema: z.object({
 *       name: z.string(),
 *       hp: z.number(),
 *       attacks: z.array(z.object({
 *         name: z.string(),
 *         damage: z.number(),
 *       })),
 *     }),
 *   },
 * }
 * ```
 */
export type ContentManifest = Record<string, ContentTypeDefinition>;

/**
 * Definition of a content type.
 */
export interface ContentTypeDefinition {
  /** Human-readable description */
  description: string;

  /** Zod schema for validating content data */
  schema: ZodType;
}
