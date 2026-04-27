import { z } from "zod";

export const GET_AVAILABLE_DAILY_DATES_INPUT_SCHEMA = z.object({
  gameId: z.number(),
});

export const GET_AVAILABLE_DAILY_DATES_RESPONSE_SCHEMA = z.object({
  dates: z.array(z.string()),
});

export type GetAvailableDailyDatesInput = z.infer<typeof GET_AVAILABLE_DAILY_DATES_INPUT_SCHEMA>;
export type GetAvailableDailyDatesResponse = z.infer<
  typeof GET_AVAILABLE_DAILY_DATES_RESPONSE_SCHEMA
>;
