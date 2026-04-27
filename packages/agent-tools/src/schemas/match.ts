import { z } from "zod";

export const setupMatchWithParametersSchema = z
  .object({
    targetDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
      .optional()
      .describe("Date to playtest (YYYY-MM-DD). For daily games, loads that day's puzzle content."),
    playerCount: z
      .number()
      .int()
      .min(1)
      .max(8)
      .optional()
      .describe("Number of players for the match (1-8)"),
  })
  .describe("Configure the user's playtest preview with specific parameters.");

export type SetupMatchWithParametersInput = z.infer<typeof setupMatchWithParametersSchema>;
