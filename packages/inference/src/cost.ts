import type { ImageGenerationUsage } from "./image-generation";

export interface CostTokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface ModelPricing {
  input: number;
  output: number;
  cacheWrites: number;
  cacheReads: number;
}

/**
 * Compute token cost in USD.
 * inputTokens from the AI SDK includes cached tokens in its total,
 * so we subtract them to get the non-cached portion billed at full input price.
 */
export function calculateCost(usage: CostTokenUsage, pricing: ModelPricing): number {
  const nonCachedInput = Math.max(
    0,
    usage.inputTokens - usage.cacheReadTokens - usage.cacheWriteTokens,
  );
  return (
    (nonCachedInput / 1_000_000) * pricing.input +
    (usage.outputTokens / 1_000_000) * pricing.output +
    (usage.cacheWriteTokens / 1_000_000) * pricing.cacheWrites +
    (usage.cacheReadTokens / 1_000_000) * pricing.cacheReads
  );
}

/**
 * Compute image generation cost in USD.
 * Uses provider-reported cost when available, falls back to token-based pricing.
 */
export function calculateImageCost(
  entries: ImageGenerationUsage[],
  prices: Map<string, ModelPricing>,
): number {
  let total = 0;
  for (const u of entries) {
    if (u.cost != null && u.cost > 0) {
      total += u.cost;
    } else {
      const price = prices.get(u.modelKey);
      if (price) {
        total +=
          (u.inputTokens / 1_000_000) * price.input + (u.outputTokens / 1_000_000) * price.output;
      }
    }
  }
  return total;
}
