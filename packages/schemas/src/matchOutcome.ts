import { z } from "zod";

export const OUTCOME_TYPE_SCHEMA = z.enum([
  "win",
  "loss",
  "draw",
  "complete",
  "eliminated",
  "quit",
]);

export const PLAYER_RESULT_SCHEMA = z.object({
  playerId: z.number().int().positive(),
  outcome: OUTCOME_TYPE_SCHEMA,
  score: z.number().optional(),
  placement: z.number().int().positive().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const MATCH_OUTCOME_SCHEMA = z.object({
  results: z.array(PLAYER_RESULT_SCHEMA).min(1),
});

export const LEADERBOARD_MODE_SCHEMA = z.enum([
  "competitive",
  "high_score",
  "low_score",
  "win_loss",
  "none",
]);

export type OutcomeType = z.infer<typeof OUTCOME_TYPE_SCHEMA>;
export type PlayerResult = z.infer<typeof PLAYER_RESULT_SCHEMA>;
export type MatchOutcomeEvent = z.infer<typeof MATCH_OUTCOME_SCHEMA>;
export type LeaderboardMode = z.infer<typeof LEADERBOARD_MODE_SCHEMA>;

/**
 * Validates that outcome data matches the declared leaderboard mode
 */
export function validateOutcomeForMode(outcome: MatchOutcomeEvent, mode: LeaderboardMode): void {
  const results = outcome.results;

  switch (mode) {
    case "competitive": {
      // Must have win/loss/draw outcomes
      if (!results.some((r) => ["win", "loss", "draw"].includes(r.outcome))) {
        throw new Error("Competitive mode requires win/loss/draw outcomes");
      }
      // Should have at least one winner (unless all draws/losses)
      const winners = results.filter((r) => r.outcome === "win");
      const allDraws = results.every((r) => r.outcome === "draw");
      const allLosses = results.every((r) => r.outcome === "loss");

      if (winners.length === 0 && !allDraws && !allLosses) {
        throw new Error("Competitive mode should have at least one winner (or all draws)");
      }
      break;
    }

    case "high_score": {
      // Must have scores
      if (!results.every((r) => r.score != null)) {
        throw new Error("High score mode requires all results to have scores");
      }
      // Usually "complete" outcome
      if (!results.every((r) => r.outcome === "complete")) {
        console.warn("High score mode typically uses 'complete' outcome");
      }
      break;
    }

    case "low_score": {
      // Must have scores
      if (!results.every((r) => r.score != null)) {
        throw new Error("Low score mode requires all results to have scores");
      }
      // Usually "complete" outcome
      if (!results.every((r) => r.outcome === "complete")) {
        console.warn("Low score mode typically uses 'complete' outcome");
      }
      break;
    }

    case "win_loss": {
      // Must have win or loss
      if (!results.every((r) => ["win", "loss"].includes(r.outcome))) {
        throw new Error("Win/loss mode requires win or loss outcomes");
      }
      // Single player only
      if (results.length > 1) {
        throw new Error("Win/loss mode is for single-player games");
      }
      break;
    }

    case "none": {
      // No validation needed
      break;
    }

    default: {
      throw new Error(`Unknown leaderboard mode: ${mode}`);
    }
  }
}
