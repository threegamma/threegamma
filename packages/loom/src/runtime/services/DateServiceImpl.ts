import { formatDateEastern } from "@fifth-door/utils";
import type { DateService, ScriptableDateService } from "../../sdk/core/services/DateService";

/**
 * Create a standard date service using real current date and time.
 * All methods are async to match SDK interface.
 */
export function createDateService(): DateService {
  return {
    async today(): Promise<string> {
      return formatDateEastern(new Date());
    },
    async now(): Promise<number> {
      return Date.now();
    },
  };
}

/**
 * Create a date service with a fixed date override.
 * Used for playtesting daily games with specific dates.
 * The `today()` method returns the override date, but `now()` still returns real time
 * so timers and other time-based features work correctly.
 *
 * @param overrideDate - The date to return from today() (YYYY-MM-DD format)
 */
export function createDateServiceWithOverride(overrideDate: string): DateService {
  return {
    async today(): Promise<string> {
      return overrideDate;
    },
    async now(): Promise<number> {
      return Date.now();
    },
  };
}

/**
 * Create a scriptable date service for testing.
 * Allows overriding the current date and time.
 */
export function createScriptableDateService(): ScriptableDateService {
  let overrideDate: string | null = null;
  let overrideNow: number | null = null;

  return {
    async today(): Promise<string> {
      if (overrideDate) {
        return overrideDate;
      }
      return formatDateEastern(new Date());
    },

    async now(): Promise<number> {
      if (overrideNow !== null) {
        return overrideNow;
      }
      return Date.now();
    },

    setDate(date: string | Date): void {
      if (typeof date === "string") {
        overrideDate = date;
      } else {
        overrideDate = formatDateEastern(date);
      }
    },

    setNow(timestamp: number): void {
      overrideNow = timestamp;
    },

    reset(): void {
      overrideDate = null;
      overrideNow = null;
    },
  };
}

/**
 * No-op date service that returns a fixed date and time.
 * Useful for tests that need deterministic dates.
 */
export const noopDate: DateService = {
  async today(): Promise<string> {
    return "2025-01-01";
  },
  async now(): Promise<number> {
    return 1735689600000; // 2025-01-01T00:00:00.000Z
  },
};
