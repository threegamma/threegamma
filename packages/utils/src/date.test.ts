import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDailyGameTargetDate } from "./date";

describe("getDailyGameTargetDate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns date in YYYY-MM-DD format", () => {
    // Set to a known time: Jan 15, 2025 at 10:00 AM UTC
    vi.setSystemTime(new Date("2025-01-15T10:00:00Z"));

    const result = getDailyGameTargetDate();

    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("returns Eastern Time date when UTC is same calendar day", () => {
    // Jan 15, 2025 at 10:00 AM UTC = 5:00 AM ET (EST, UTC-5)
    // Both UTC and ET are on Jan 15
    vi.setSystemTime(new Date("2025-01-15T10:00:00Z"));

    const result = getDailyGameTargetDate();

    expect(result).toBe("2025-01-15");
  });

  it("returns previous day in Eastern Time when UTC is past midnight but ET is not", () => {
    // Jan 15, 2025 at 3:00 AM UTC = Jan 14 at 10:00 PM ET (EST, UTC-5)
    // UTC is Jan 15, but ET is still Jan 14
    vi.setSystemTime(new Date("2025-01-15T03:00:00Z"));

    const result = getDailyGameTargetDate();

    expect(result).toBe("2025-01-14");
  });

  it("handles DST transition in spring (EST -> EDT)", () => {
    // March 9, 2025: DST starts at 2:00 AM ET
    // Before DST: EST (UTC-5), After DST: EDT (UTC-4)

    // March 9, 2025 at 6:00 AM UTC = 1:00 AM EST (before DST switch)
    vi.setSystemTime(new Date("2025-03-09T06:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-03-09");

    // March 9, 2025 at 8:00 AM UTC = 4:00 AM EDT (after DST switch, clock jumped from 2 to 3)
    vi.setSystemTime(new Date("2025-03-09T08:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-03-09");
  });

  it("handles DST transition in fall (EDT -> EST)", () => {
    // November 2, 2025: DST ends at 2:00 AM ET
    // Before DST: EDT (UTC-4), After DST: EST (UTC-5)

    // November 2, 2025 at 5:00 AM UTC = 1:00 AM EDT (before DST ends)
    vi.setSystemTime(new Date("2025-11-02T05:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-11-02");

    // November 2, 2025 at 7:00 AM UTC = 2:00 AM EST (after DST ends)
    vi.setSystemTime(new Date("2025-11-02T07:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-11-02");
  });

  it("handles the critical rollover time at midnight Eastern", () => {
    // Test right before and after midnight ET

    // Jan 15, 2025 at 4:59 AM UTC = 11:59 PM ET on Jan 14 (EST)
    vi.setSystemTime(new Date("2025-01-15T04:59:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-01-14");

    // Jan 15, 2025 at 5:00 AM UTC = 12:00 AM ET on Jan 15 (EST)
    vi.setSystemTime(new Date("2025-01-15T05:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-01-15");
  });

  it("handles summer rollover time (EDT, UTC-4)", () => {
    // In summer, ET is EDT (UTC-4), so midnight ET = 4:00 AM UTC

    // July 15, 2025 at 3:59 AM UTC = 11:59 PM EDT on July 14
    vi.setSystemTime(new Date("2025-07-15T03:59:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-07-14");

    // July 15, 2025 at 4:00 AM UTC = 12:00 AM EDT on July 15
    vi.setSystemTime(new Date("2025-07-15T04:00:00Z"));
    expect(getDailyGameTargetDate()).toBe("2025-07-15");
  });
});
