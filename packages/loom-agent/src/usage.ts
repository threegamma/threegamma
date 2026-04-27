import type { LanguageModelUsage } from "ai";
import { z } from "zod";

export const usageSummarySchema = z.object({
  inputTokens: z.number().default(0),
  outputTokens: z.number().default(0),
  totalTokens: z.number().default(0),
  cacheReadTokens: z.number().default(0),
  cacheWriteTokens: z.number().default(0),
  reasoningTokens: z.number().default(0),
});

export type UsageSummary = z.infer<typeof usageSummarySchema>;

export function emptyUsageSummary(): UsageSummary {
  return usageSummarySchema.parse({});
}

export function fromAISDKUsage(usage: LanguageModelUsage): UsageSummary {
  return {
    inputTokens: usage.inputTokens ?? 0,
    outputTokens: usage.outputTokens ?? 0,
    totalTokens: usage.totalTokens ?? 0,
    cacheReadTokens: usage.inputTokenDetails?.cacheReadTokens ?? 0,
    cacheWriteTokens: usage.inputTokenDetails?.cacheWriteTokens ?? 0,
    reasoningTokens: usage.outputTokenDetails?.reasoningTokens ?? 0,
  };
}

export function addUsageSummary(total: UsageSummary, next: UsageSummary): UsageSummary {
  return {
    inputTokens: total.inputTokens + next.inputTokens,
    outputTokens: total.outputTokens + next.outputTokens,
    totalTokens: total.totalTokens + next.totalTokens,
    cacheReadTokens: total.cacheReadTokens + next.cacheReadTokens,
    cacheWriteTokens: total.cacheWriteTokens + next.cacheWriteTokens,
    reasoningTokens: total.reasoningTokens + next.reasoningTokens,
  };
}

/** Parses serialized turn result (e.g. from Inngest step) into shape needed for span logging. */
export const SERIALIZED_TURN_RESULT_SCHEMA = z.looseObject({
  finishReason: z.string().nullable().optional(),
  toolCallCount: z.number().default(0),
  text: z.string().default(""),
  toolNames: z.array(z.string()).default([]),
  usage: usageSummarySchema.nullable().optional(),
});
