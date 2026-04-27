/**
 * Rank definitions mapping percentage thresholds to rank names.
 * Used by both getRank() and the progress bar to ensure consistency.
 * Ordered from highest to lowest threshold.
 */
export const RANKS = [
  { threshold: 100, name: "Queen Bee" },
  { threshold: 70, name: "Genius" },
  { threshold: 50, name: "Amazing" },
  { threshold: 40, name: "Great" },
  { threshold: 25, name: "Nice" },
  { threshold: 15, name: "Solid" },
  { threshold: 8, name: "Good" },
  { threshold: 2, name: "Moving Up" },
  { threshold: 0, name: "Beginner" },
] as const;

/** Thresholds extracted for progress bar segments (ascending order) */
export const RANK_THRESHOLDS = [...RANKS].reverse().map((r) => r.threshold);
