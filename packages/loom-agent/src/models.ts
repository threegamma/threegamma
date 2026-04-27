import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import type { LoomAgentEffort, LoomAgentModelKey } from "@fifth-door/loom";
import type { LanguageModel } from "ai";

/** Resolve model key to AI SDK LanguageModel */
export function resolveModel(key?: LoomAgentModelKey): LanguageModel {
  let model: LanguageModel;
  switch (key) {
    case "CLAUDE_4_6_OPUS":
      model = anthropic("claude-opus-4-6");
      break;
    case "CLAUDE_4_5_OPUS":
      model = anthropic("claude-opus-4-5-20251101");
      break;
    case "CLAUDE_4_6_SONNET":
      model = anthropic("claude-sonnet-4-6");
      break;
    case "CLAUDE_4_5_SONNET":
      model = anthropic("claude-sonnet-4-5-20250929");
      break;
    case "GPT_5_2":
      model = openai("gpt-5.2");
      break;
    case "GPT_5_4":
      model = openai("gpt-5.4");
      break;
    default:
      model = anthropic("claude-opus-4-6");
  }
  return model;
}

function resolveBudgetThinking(effort?: LoomAgentEffort): {
  thinking: { type: "enabled"; budgetTokens: number };
} {
  switch (effort) {
    case "low":
      return { thinking: { type: "enabled", budgetTokens: 2048 } };
    case "medium":
      return { thinking: { type: "enabled", budgetTokens: 8192 } };
    case "high":
      return { thinking: { type: "enabled", budgetTokens: 32768 } };
    case "non-adaptive":
      return { thinking: { type: "enabled", budgetTokens: 16384 } };
    default:
      return { thinking: { type: "enabled", budgetTokens: 32768 } };
  }
}

function resolveAdaptiveEffort(effort?: LoomAgentEffort): "low" | "medium" | "high" | undefined {
  if (effort === "low" || effort === "medium" || effort === "high") {
    return effort;
  }
  return undefined;
}

type OpenAIReasoningEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh";

function mapEffortToOpenAI(effort?: LoomAgentEffort): OpenAIReasoningEffort {
  switch (effort) {
    case "low":
      return "low";
    case "medium":
      return "medium";
    case "high":
      return "high";
    default:
      return "high";
  }
}

/** Resolve OpenAI provider options for reasoning models. */
export function resolveOpenAIOptions(effort?: LoomAgentEffort): {
  reasoningEffort: OpenAIReasoningEffort;
} {
  return { reasoningEffort: mapEffortToOpenAI(effort) };
}

export function isOpenAIModel(modelKey?: LoomAgentModelKey): boolean {
  return modelKey === "GPT_5_2" || modelKey === "GPT_5_4";
}

/**
 * Resolve Anthropic provider options for model + effort.
 * Opus 4.6 uses adaptive thinking unless explicitly set to non-adaptive.
 */
export function resolveAnthropicOptions(
  modelKey?: LoomAgentModelKey,
  effort?: LoomAgentEffort,
  disableThinking?: boolean,
): {
  thinking: { type: "adaptive" } | { type: "enabled"; budgetTokens: number } | { type: "disabled" };
  effort?: "low" | "medium" | "high";
} {
  if (disableThinking) {
    return { thinking: { type: "disabled" } };
  }

  const isOpus46 = !modelKey || modelKey === "CLAUDE_4_6_OPUS";
  if (isOpus46 && effort !== "non-adaptive") {
    return {
      thinking: { type: "adaptive" },
      effort: resolveAdaptiveEffort(effort),
    };
  }

  return resolveBudgetThinking(effort);
}
