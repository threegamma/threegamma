/**
 * Shared formatter for Eastern Time dates.
 * Uses en-CA locale which formats as YYYY-MM-DD.
 */
const easternDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Format a Date object as YYYY-MM-DD in Eastern Time (America/New_York).
 * Automatically handles daylight saving time transitions.
 * @param date - The date to format
 * @returns Date string in YYYY-MM-DD format
 */
export function formatDateEastern(date: Date): string {
  return easternDateFormatter.format(date);
}

/**
 * Get today's date in Eastern Time (America/New_York).
 * Automatically handles daylight saving time transitions.
 * @returns Date string in YYYY-MM-DD format
 */
export function getDailyGameTargetDate(): string {
  return formatDateEastern(new Date());
}
