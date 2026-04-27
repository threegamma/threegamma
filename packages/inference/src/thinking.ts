import type { Model } from "./models";
import { usesAdaptiveThinking } from "./models";
import type { ThinkingConfig, ThinkingEffort } from "./types";

/**
 * Minimum max_tokens for adaptive thinking models.
 * Adaptive thinking shares the max_tokens pool between thinking and output,
 * so the total must be large enough for deep reasoning plus full output.
 */
const ADAPTIVE_MIN_MAX_TOKENS = 128_000;

const DEFAULT_THINKING_EFFORT: ThinkingEffort = "high";

const EFFORT_TO_BUDGET: Record<ThinkingEffort, number> = {
  low: 5000,
  medium: 10000,
  high: 25000,
};

interface AnthropicThinkingParams {
  /** Final max_tokens to send to the API */
  maxTokens: number;
  /** Spread into the API request body */
  apiParams: Record<string, unknown>;
}

/**
 * Build Anthropic-specific thinking API params from a model-agnostic ThinkingConfig.
 *
 * Thinking type is determined by: explicit `config.type` override > model capability.
 *
 * - Adaptive: uses `thinking: { type: "adaptive" }` with effort-based output_config
 * - Budget: uses `thinking: { type: "enabled", budget_tokens }`,
 *   and adds budget to max_tokens (Anthropic requires max_tokens > budget_tokens)
 */
export function buildAnthropicThinkingParams(
  model: Model,
  config: ThinkingConfig | undefined,
  callerMaxTokens: number,
): AnthropicThinkingParams {
  if (!config) {
    return { maxTokens: callerMaxTokens, apiParams: {} };
  }

  const effort = config.effort ?? DEFAULT_THINKING_EFFORT;

  // Explicit type override takes precedence, otherwise model capability decides
  const useAdaptive = config.type ? config.type === "adaptive" : usesAdaptiveThinking(model);

  if (useAdaptive) {
    return {
      maxTokens: Math.max(callerMaxTokens, ADAPTIVE_MIN_MAX_TOKENS),
      apiParams: {
        thinking: { type: "adaptive" as const },
        ...(effort !== DEFAULT_THINKING_EFFORT && {
          output_config: { effort },
        }),
      },
    };
  }

  // Budget-style thinking: budget_tokens must fit inside max_tokens
  const budget = config.budget ?? EFFORT_TO_BUDGET[effort];

  return {
    maxTokens: callerMaxTokens + budget,
    apiParams: {
      thinking: {
        type: "enabled" as const,
        budget_tokens: budget,
      },
    },
  };
}
