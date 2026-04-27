// Model constants - ONLY these models are allowed
export const MODELS = {
  // Anthropic models
  CLAUDE_4_6_OPUS: "claude-opus-4-6",
  CLAUDE_4_5_OPUS: "claude-opus-4-5-20251101",
  CLAUDE_4_1_OPUS: "claude-opus-4-1-20250805",
  CLAUDE_4_SONNET: "claude-sonnet-4-20250514",
  CLAUDE_4_6_SONNET: "claude-sonnet-4-6",
  CLAUDE_4_5_SONNET: "claude-sonnet-4-5-20250929",
  CLAUDE_3_5_HAIKU: "claude-3-5-haiku-latest",
  CLAUDE_4_5_HAIKU: "claude-haiku-4-5-20251001",
  // Google Gemini 3 models
  GEMINI_3_PRO: "gemini-3-pro-preview",
  GEMINI_3_FLASH: "gemini-3-flash-preview",
  // OpenRouter models
  GPT_5_2: "openai/gpt-5.2",
  GPT_5_4: "openai/gpt-5.4",
  GPT_5_MINI: "openai/gpt-5-mini",
  GPT_5_NANO: "openai/gpt-5-nano",
  META_LLAMA_3_8B_INSTRUCT_FREE: "meta-llama/llama-3.3-8b-instruct:free",
  // Groq models (direct Groq API)
  GROQ_LLAMA_3_1_8B: "llama-3.1-8b-instant",
  GROQ_LLAMA_3_3_70B: "llama-3.3-70b-versatile",
  GROQ_KIMI_K2_INSTRUCT: "moonshotai/kimi-k2-instruct-0905",
  GROQ_GPT_OSS_120B: "openai/gpt-oss-120b",
  // Embedding models
  TEXT_EMBEDDING_3_SMALL: "openai/text-embedding-3-small",
} as const;

export type Model = (typeof MODELS)[keyof typeof MODELS];

export type ModelKey = keyof typeof MODELS;

/**
 * Get the ModelKey (e.g., "CLAUDE_4_5_SONNET") from a Model string (e.g., "claude-sonnet-4-5-20250929")
 */
export function getModelKey(model: Model): ModelKey | undefined {
  for (const [key, value] of Object.entries(MODELS)) {
    if (value === model) {
      return key as ModelKey;
    }
  }
  return undefined;
}

// Provider types
export type ProviderType = "anthropic" | "openrouter" | "groq" | "gemini";

/**
 * Detect provider type from model string
 */
export function getProviderFromModel(model: Model): ProviderType {
  if (isAnthropicModel(model)) {
    return "anthropic";
  }
  if (isGeminiModel(model)) {
    return "gemini";
  }
  if (isGroqModel(model)) {
    return "groq";
  }
  // OpenRouter models (have provider prefix like "openai/", "meta-llama/", etc.)
  return "openrouter";
}

// Helper functions for routing
export function isAnthropicModel(model: string): boolean {
  return model.startsWith("claude") || model.includes("anthropic");
}

export function isGroqModel(model: string): boolean {
  return [
    "llama-3.1-8b-instant",
    "llama-3.3-70b-versatile",
    "moonshotai/kimi-k2-instruct-0905",
  ].includes(model);
}

export function isGeminiModel(model: string): boolean {
  return model.startsWith("gemini");
}

// Model capability tiers
export type ModelTier = "high-intelligence" | "fast" | "balanced";

/**
 * Map models to their capability tiers
 */
export const MODEL_TIERS: Record<Model, ModelTier> = {
  // High intelligence models
  [MODELS.CLAUDE_4_6_OPUS]: "high-intelligence",
  [MODELS.CLAUDE_4_5_OPUS]: "high-intelligence",
  [MODELS.CLAUDE_4_1_OPUS]: "high-intelligence",
  [MODELS.CLAUDE_4_6_SONNET]: "high-intelligence",
  [MODELS.CLAUDE_4_5_SONNET]: "high-intelligence",
  [MODELS.CLAUDE_4_SONNET]: "high-intelligence",
  [MODELS.GPT_5_2]: "high-intelligence",
  [MODELS.GPT_5_4]: "high-intelligence",
  [MODELS.GROQ_KIMI_K2_INSTRUCT]: "high-intelligence",
  [MODELS.GEMINI_3_PRO]: "high-intelligence",

  // Fast models
  [MODELS.GROQ_GPT_OSS_120B]: "fast",
  [MODELS.GROQ_LLAMA_3_1_8B]: "fast",
  [MODELS.CLAUDE_3_5_HAIKU]: "fast",
  [MODELS.CLAUDE_4_5_HAIKU]: "fast",
  [MODELS.GPT_5_NANO]: "fast",
  [MODELS.META_LLAMA_3_8B_INSTRUCT_FREE]: "fast",
  [MODELS.GEMINI_3_FLASH]: "fast",

  // Balanced models
  [MODELS.GROQ_LLAMA_3_3_70B]: "balanced",
  [MODELS.GPT_5_MINI]: "balanced",

  // Embedding models (shouldn't use failover)
  [MODELS.TEXT_EMBEDDING_3_SMALL]: "fast",
};

/**
 * Get the tier for a given model
 */
export function getModelTier(model: Model): ModelTier {
  return MODEL_TIERS[model] || "balanced";
}

/**
 * Models that use adaptive thinking (Opus 4.6+).
 * All other Anthropic models use enabled thinking with explicit budget.
 */
const ADAPTIVE_THINKING_MODELS: Set<Model> = new Set([MODELS.CLAUDE_4_6_OPUS]);

export function usesAdaptiveThinking(model: Model): boolean {
  return ADAPTIVE_THINKING_MODELS.has(model);
}
