import { RANKS } from "./constants";

/**
 * Get rank name for current score.
 */
export function getRank(score: number, maxScore: number): string {
  if (maxScore === 0) return "Beginner";
  const percentage = (score / maxScore) * 100;

  for (const rank of RANKS) {
    if (percentage >= rank.threshold) {
      return rank.name;
    }
  }

  return "Beginner";
}
