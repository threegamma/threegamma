import { z } from "zod";

export const BOT_SET_STATUS_INPUT = z.object({
  matchId: z.number(),
  playerId: z.number(),
  isBot: z.boolean(),
});

export const BOT_SET_STATUS_OUTPUT = z.object({
  success: z.boolean(),
});

export const BOT_SLOTS_INPUT = z.object({
  matchId: z.number(),
});

export const BOT_SLOTS_OUTPUT = z.object({
  botSlots: z.array(z.number()),
});

export const BOT_TRIGGER_INPUT = z.object({
  matchId: z.number(),
});

export const BOT_TRIGGER_OUTPUT = z.object({
  triggered: z.boolean(),
});
