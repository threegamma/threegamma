import type { ConnectionsState } from "../state";

/** Check if a guess has exactly 3 of 4 words from a single category. */
export function isOneAway(state: ConnectionsState, selectedIndices: number[]): boolean {
  const categoryIndices = selectedIndices.map((i) => state.board[i].categoryIndex);
  const counts = new Map<number, number>();
  for (const ci of categoryIndices) {
    counts.set(ci, (counts.get(ci) ?? 0) + 1);
  }
  for (const count of counts.values()) {
    if (count === 3) return true;
  }
  return false;
}

/** Return the category index if all 4 selected words belong to one category, or null. */
export function checkGuess(state: ConnectionsState, selectedIndices: number[]): number | null {
  const categoryIndices = selectedIndices.map((i) => state.board[i].categoryIndex);
  const unique = new Set(categoryIndices);
  if (unique.size === 1) return categoryIndices[0];
  return null;
}

/** Check whether this exact set of board indices was already guessed. */
export function isDuplicateGuess(state: ConnectionsState, selectedIndices: number[]): boolean {
  const sorted = [...selectedIndices].sort((a, b) => a - b);
  return state.previousGuesses.some(
    (prev) => prev.length === sorted.length && prev.every((v, i) => v === sorted[i]),
  );
}

const TIME_BONUS_CAP_SECONDS = 600;

/** Score = mistakes remaining × 1000 + time bonus (seconds under 10-minute cap). */
export function computeScore(state: ConnectionsState, nowMs: number): number {
  const elapsedSeconds = state.timerStartedAt
    ? Math.floor((nowMs - state.timerStartedAt) / 1000)
    : 0;
  const timeBonus = Math.max(0, TIME_BONUS_CAP_SECONDS - elapsedSeconds);
  return state.mistakesRemaining * 1000 + timeBonus;
}
