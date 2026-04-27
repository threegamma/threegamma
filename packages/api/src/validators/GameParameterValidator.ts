import type { PlayStyle } from "@fifth-door/schemas";
import { getDailyGameTargetDate } from "@fifth-door/utils";

interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateGameParameters(
  playStyle: PlayStyle,
  parameters: Record<string, unknown>,
): ValidationResult {
  const errors: string[] = [];

  switch (playStyle) {
    case "daily":
      // Daily games MUST have targetDate parameter
      if (!parameters.targetDate) {
        errors.push("Daily games require targetDate parameter");
      } else if (typeof parameters.targetDate !== "string") {
        errors.push("targetDate must be a string");
      } else if (!/^\d{4}-\d{2}-\d{2}$/.test(parameters.targetDate)) {
        errors.push("targetDate must be in YYYY-MM-DD format (e.g., 2025-01-15)");
      }
      break;

    case "standard":
      break;

    default:
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Apply default parameters for a given play style
 */
export function applyDefaultParameters(
  playStyle: PlayStyle,
  parameters: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...parameters };

  switch (playStyle) {
    case "daily":
      // Default targetDate to today (Eastern time) if not provided
      if (!result.targetDate) {
        result.targetDate = getDailyGameTargetDate();
      }
      break;
  }

  return result;
}
