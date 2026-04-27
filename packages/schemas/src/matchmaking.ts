import { z } from "zod";

export const CHECK_DAILY_GAME_ELIGIBILITY_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  date: z.string(),
});

export const CHECK_DAILY_GAME_ELIGIBILITY_RESPONSE_SCHEMA = z.object({
  canPlay: z.boolean(),
  reason: z.string().optional(),
  matchStatus: z.string().optional(),
});

export type CheckDailyGameEligibilityInput = z.infer<
  typeof CHECK_DAILY_GAME_ELIGIBILITY_INPUT_SCHEMA
>;
export type CheckDailyGameEligibilityResponse = z.infer<
  typeof CHECK_DAILY_GAME_ELIGIBILITY_RESPONSE_SCHEMA
>;
