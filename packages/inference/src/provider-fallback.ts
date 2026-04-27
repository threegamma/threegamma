import { logger } from "@fifth-door/logger";
import {
  getModelTier,
  getProviderFromModel,
  MODELS,
  type Model,
  type ModelTier,
  type ProviderType,
} from "./models";

/**
 * Default fallback chains by tier
 * These represent equivalent or slightly lower capability models across providers
 */
const DEFAULT_FALLBACK_CHAINS: Record<ModelTier, Model[]> = {
  "high-intelligence": [
    MODELS.CLAUDE_4_5_OPUS,
    MODELS.CLAUDE_4_5_SONNET,
    MODELS.CLAUDE_4_SONNET,
    MODELS.GPT_5_2,
    MODELS.GROQ_KIMI_K2_INSTRUCT,
  ],
  balanced: [
    MODELS.CLAUDE_4_5_SONNET,
    MODELS.CLAUDE_4_SONNET,
    MODELS.GPT_5_MINI,
    MODELS.GROQ_LLAMA_3_3_70B,
  ],
  fast: [
    MODELS.GROQ_GPT_OSS_120B,
    MODELS.GROQ_LLAMA_3_1_8B,
    MODELS.GROQ_LLAMA_3_3_70B,
    MODELS.CLAUDE_4_5_HAIKU,
    MODELS.CLAUDE_3_5_HAIKU,
    MODELS.GPT_5_NANO,
  ],
};

/**
 * Get fallback chain for a model, excluding the original model and ensuring
 * we try different providers
 */
export function getFallbackChain(originalModel: Model): Model[] {
  const tier = getModelTier(originalModel);
  const originalProvider = getProviderFromModel(originalModel);
  const chain = DEFAULT_FALLBACK_CHAINS[tier];

  // Filter out the original model and prioritize different providers
  const fallbacks = chain.filter((m) => m !== originalModel);

  // Sort to prioritize different providers first
  return fallbacks.sort((a, b) => {
    const providerA = getProviderFromModel(a);
    const providerB = getProviderFromModel(b);

    // Prioritize different providers
    if (providerA === originalProvider && providerB !== originalProvider) {
      return 1;
    }
    if (providerA !== originalProvider && providerB === originalProvider) {
      return -1;
    }
    return 0;
  });
}

/**
 * Check if an error should trigger provider failover
 */
export function shouldTriggerFailover(error: unknown): boolean {
  const errorWithStatus = error as {
    status?: number;
    code?: string;
    message?: string;
    type?: string;
  };

  // Rate limits - always failover
  if (errorWithStatus?.status === 429) {
    logger.warn("🔄 Rate limit detected, triggering provider failover");
    return true;
  }

  // Server errors - these warrant trying a different provider
  if (
    errorWithStatus?.status === 500 ||
    errorWithStatus?.status === 502 ||
    errorWithStatus?.status === 503 ||
    errorWithStatus?.status === 504
  ) {
    logger.warn(`🔄 Server error ${errorWithStatus.status} detected, triggering provider failover`);
    return true;
  }

  // Authentication failures (provider-specific API key issues)
  if (
    errorWithStatus?.status === 401 ||
    errorWithStatus?.status === 403 ||
    errorWithStatus?.message?.toLowerCase().includes("authentication") ||
    errorWithStatus?.message?.toLowerCase().includes("api key")
  ) {
    logger.warn("🔄 Authentication error detected, triggering provider failover");
    return true;
  }

  // Overloaded errors from Anthropic
  if (
    errorWithStatus?.type === "overloaded_error" ||
    errorWithStatus?.message?.toLowerCase().includes("overloaded")
  ) {
    logger.warn("🔄 Provider overloaded, triggering provider failover");
    return true;
  }

  // Don't failover for client errors (bad requests, validation, etc.)
  if (errorWithStatus?.status && errorWithStatus.status >= 400 && errorWithStatus.status < 500) {
    // These are request issues, not provider issues
    return false;
  }

  return false;
}

/**
 * Check if API key is available for a provider
 */
export function isProviderAvailable(provider: ProviderType): boolean {
  switch (provider) {
    case "anthropic":
      return !!process.env.ANTHROPIC_API_KEY;
    case "openrouter":
      return !!process.env.OPENROUTER_API_KEY;
    case "groq":
      return !!process.env.GROQ_API_KEY;
    default:
      return false;
  }
}

/**
 * Filter fallback models to only those with available API keys
 */
export function getAvailableFallbacks(fallbacks: Model[]): Model[] {
  return fallbacks.filter((model) => {
    const provider = getProviderFromModel(model);
    return isProviderAvailable(provider);
  });
}
