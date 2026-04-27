/**
 * Date service for games that need to know the current date.
 *
 * Used primarily for daily games to load date-specific content.
 * Can be mocked in tests to simulate different dates.
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 *
 * @example Daily puzzle (required)
 * ```typescript
 * const puzzle = await services.content.require("puzzle", await services.date.today());
 * state.question = puzzle.question;
 * state.hints = puzzle.hints;
 * ```
 *
 * @example Seasonal content (optional with fallback)
 * ```typescript
 * const month = parseInt((await services.date.today()).split("-")[1]);
 * const season = month <= 2 || month === 12 ? "winter" : "summer";
 * const monsters = await services.content.get("monsters", season);
 * if (monsters) {
 *   state.seasonalMonsters = monsters;
 * }
 * ```
 */
export interface DateService {
  /**
   * Get today's date as YYYY-MM-DD string.
   * @returns Date string like "2025-12-20"
   */
  today(): Promise<string>;

  /**
   * Get current timestamp in milliseconds.
   * Use for timers and elapsed time calculations.
   * @returns Milliseconds since epoch (like Date.now())
   *
   * @example Timer start
   * ```typescript
   * state.timerStartedAt = await services.date.now();
   * ```
   */
  now(): Promise<number>;
}

/**
 * Extended date service for testing.
 * Allows overriding the current date and time.
 */
export interface ScriptableDateService extends DateService {
  /**
   * Override the current date.
   * @param date - Date string (YYYY-MM-DD) or Date object
   */
  setDate(date: string | Date): void;

  /**
   * Override the current timestamp.
   * @param timestamp - Milliseconds since epoch
   */
  setNow(timestamp: number): void;

  /**
   * Reset to real current date and time.
   */
  reset(): void;
}
