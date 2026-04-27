import { z } from "zod";

export const SUBMIT_RULEBOOK_SCHEMA = z.object({
  gameId: z.number(),
});

export const SUBMIT_RULEBOOK_RESPONSE_SCHEMA = z.object({
  success: z.boolean(),
  message: z.string(),
});

export type SubmitRulebook = z.infer<typeof SUBMIT_RULEBOOK_SCHEMA>;
export type SubmitRulebookResponse = z.infer<typeof SUBMIT_RULEBOOK_RESPONSE_SCHEMA>;
