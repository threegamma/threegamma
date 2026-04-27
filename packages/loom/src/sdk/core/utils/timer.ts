/**
 * Get elapsed seconds from a start timestamp (server-authoritative).
 *
 * Store a start timestamp via `services.date.now()` in state. The platform
 * automatically extracts elapsed time from `state.timerStartedAt` at match
 * end for leaderboard `bestTime` — no need to include it in PlayerResult.
 *
 * @param startedAt Timestamp from services.date.now() when timer started
 * @param now Optional current timestamp (for testability). Defaults to Date.now()
 * @returns Elapsed whole seconds
 *
 * @example
 * ```typescript
 * // In setup or onEnter
 * state.timerStartedAt = await services.date.now();
 *
 * // Check elapsed in onAction
 * const now = await services.date.now();
 * const elapsed = getElapsedSeconds(state.timerStartedAt, now);
 * if (elapsed >= state.timerDurationSeconds) { ... }
 * ```
 */
export function getElapsedSeconds(startedAt: number, now?: number): number {
  return Math.floor(((now ?? Date.now()) - startedAt) / 1000);
}
