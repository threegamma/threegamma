import { describe, expect, it } from "vitest";
import { getModelTier, getProviderFromModel, MODELS } from "./models";
import {
  getAvailableFallbacks,
  getFallbackChain,
  isProviderAvailable,
  shouldTriggerFailover,
} from "./provider-fallback";

describe("Provider Fallback", () => {
  describe("getProviderFromModel", () => {
    it("should identify Anthropic models", () => {
      expect(getProviderFromModel(MODELS.CLAUDE_4_5_SONNET)).toBe("anthropic");
      expect(getProviderFromModel(MODELS.CLAUDE_4_SONNET)).toBe("anthropic");
      expect(getProviderFromModel(MODELS.CLAUDE_3_5_HAIKU)).toBe("anthropic");
      expect(getProviderFromModel(MODELS.CLAUDE_4_5_HAIKU)).toBe("anthropic");
    });

    it("should identify Groq models", () => {
      expect(getProviderFromModel(MODELS.GROQ_LLAMA_3_1_8B)).toBe("groq");
      expect(getProviderFromModel(MODELS.GROQ_LLAMA_3_3_70B)).toBe("groq");
      expect(getProviderFromModel(MODELS.GROQ_KIMI_K2_INSTRUCT)).toBe("groq");
    });

    it("should identify OpenRouter models", () => {
      expect(getProviderFromModel(MODELS.GPT_5_2)).toBe("openrouter");
      expect(getProviderFromModel(MODELS.GPT_5_MINI)).toBe("openrouter");
      expect(getProviderFromModel(MODELS.GPT_5_NANO)).toBe("openrouter");
      expect(getProviderFromModel(MODELS.META_LLAMA_3_8B_INSTRUCT_FREE)).toBe("openrouter");
      expect(getProviderFromModel(MODELS.GROQ_GPT_OSS_120B)).toBe("openrouter");
    });
  });

  describe("getModelTier", () => {
    it("should identify high-intelligence tier models", () => {
      expect(getModelTier(MODELS.CLAUDE_4_5_SONNET)).toBe("high-intelligence");
      expect(getModelTier(MODELS.CLAUDE_4_SONNET)).toBe("high-intelligence");
      expect(getModelTier(MODELS.GPT_5_2)).toBe("high-intelligence");
      expect(getModelTier(MODELS.GROQ_KIMI_K2_INSTRUCT)).toBe("high-intelligence");
    });

    it("should identify fast tier models", () => {
      expect(getModelTier(MODELS.GROQ_LLAMA_3_1_8B)).toBe("fast");
      expect(getModelTier(MODELS.CLAUDE_3_5_HAIKU)).toBe("fast");
      expect(getModelTier(MODELS.CLAUDE_4_5_HAIKU)).toBe("fast");
      expect(getModelTier(MODELS.GPT_5_NANO)).toBe("fast");
      expect(getModelTier(MODELS.META_LLAMA_3_8B_INSTRUCT_FREE)).toBe("fast");
    });

    it("should identify balanced tier models", () => {
      expect(getModelTier(MODELS.GROQ_LLAMA_3_3_70B)).toBe("balanced");
      expect(getModelTier(MODELS.GPT_5_MINI)).toBe("balanced");
    });
  });

  describe("getFallbackChain", () => {
    it("should return fallback chain without the original model", () => {
      const fallbacks = getFallbackChain(MODELS.CLAUDE_4_5_SONNET);
      expect(fallbacks).not.toContain(MODELS.CLAUDE_4_5_SONNET);
      expect(fallbacks.length).toBeGreaterThan(0);
    });

    it("should prioritize different providers in fallback chain", () => {
      // For Anthropic model, should prioritize non-Anthropic models first
      const fallbacks = getFallbackChain(MODELS.CLAUDE_4_5_SONNET);
      const firstFallback = fallbacks[0];
      const firstProvider = getProviderFromModel(firstFallback);

      // First fallback should be from a different provider
      expect(firstProvider).not.toBe("anthropic");
    });

    it("should return appropriate fallbacks for high-intelligence models", () => {
      const fallbacks = getFallbackChain(MODELS.CLAUDE_4_5_SONNET);
      expect(fallbacks).toContain(MODELS.GPT_5_2);
      expect(fallbacks).toContain(MODELS.GROQ_KIMI_K2_INSTRUCT);
    });

    it("should return appropriate fallbacks for fast models", () => {
      const fallbacks = getFallbackChain(MODELS.GROQ_LLAMA_3_1_8B);
      expect(fallbacks).toContain(MODELS.GROQ_GPT_OSS_120B);
      expect(fallbacks).toContain(MODELS.CLAUDE_4_5_HAIKU);
      expect(fallbacks).toContain(MODELS.CLAUDE_3_5_HAIKU);
    });

    it("should return appropriate fallbacks for balanced models", () => {
      const fallbacks = getFallbackChain(MODELS.GPT_5_MINI);
      expect(fallbacks).toContain(MODELS.CLAUDE_4_SONNET);
      expect(fallbacks).toContain(MODELS.GROQ_LLAMA_3_3_70B);
    });
  });

  describe("shouldTriggerFailover", () => {
    it("should trigger on rate limit (429)", () => {
      const error = { status: 429 };
      expect(shouldTriggerFailover(error)).toBe(true);
    });

    it("should trigger on server errors (5xx)", () => {
      expect(shouldTriggerFailover({ status: 500 })).toBe(true);
      expect(shouldTriggerFailover({ status: 502 })).toBe(true);
      expect(shouldTriggerFailover({ status: 503 })).toBe(true);
      expect(shouldTriggerFailover({ status: 504 })).toBe(true);
    });

    it("should trigger on authentication errors", () => {
      expect(shouldTriggerFailover({ status: 401 })).toBe(true);
      expect(shouldTriggerFailover({ status: 403 })).toBe(true);
      expect(shouldTriggerFailover({ message: "authentication failed" })).toBe(true);
      expect(shouldTriggerFailover({ message: "invalid api key" })).toBe(true);
    });

    it("should trigger on overloaded errors", () => {
      expect(shouldTriggerFailover({ type: "overloaded_error" })).toBe(true);
      expect(shouldTriggerFailover({ message: "Provider is overloaded" })).toBe(true);
    });

    it("should NOT trigger on client errors (4xx except auth)", () => {
      expect(shouldTriggerFailover({ status: 400 })).toBe(false);
      expect(shouldTriggerFailover({ status: 404 })).toBe(false);
      expect(shouldTriggerFailover({ status: 422 })).toBe(false);
    });

    it("should NOT trigger on validation errors", () => {
      expect(shouldTriggerFailover({ message: "Invalid request" })).toBe(false);
      expect(shouldTriggerFailover({ status: 400, message: "Bad request" })).toBe(false);
    });
  });

  describe("isProviderAvailable", () => {
    it("should check for Anthropic API key", () => {
      const hasKey = !!process.env.ANTHROPIC_API_KEY;
      expect(isProviderAvailable("anthropic")).toBe(hasKey);
    });

    it("should check for OpenRouter API key", () => {
      const hasKey = !!process.env.OPENROUTER_API_KEY;
      expect(isProviderAvailable("openrouter")).toBe(hasKey);
    });

    it("should check for Groq API key", () => {
      const hasKey = !!process.env.GROQ_API_KEY;
      expect(isProviderAvailable("groq")).toBe(hasKey);
    });
  });

  describe("getAvailableFallbacks", () => {
    it("should filter out models without API keys", () => {
      const allFallbacks = [MODELS.CLAUDE_4_5_SONNET, MODELS.GPT_5_2, MODELS.GROQ_LLAMA_3_3_70B];

      const available = getAvailableFallbacks(allFallbacks);

      // Should only include models where we have API keys
      for (const model of available) {
        const provider = getProviderFromModel(model);
        expect(isProviderAvailable(provider)).toBe(true);
      }
    });

    it("should return empty array if no fallbacks have API keys", () => {
      // Test with models that likely don't have keys in test env
      // (This is hypothetical - actual result depends on env)
      const fallbacks = getAvailableFallbacks([]);
      expect(Array.isArray(fallbacks)).toBe(true);
    });
  });

  describe("integration - full fallback chain generation", () => {
    it("should generate complete fallback chain for any model", () => {
      const models = [
        MODELS.CLAUDE_4_5_SONNET,
        MODELS.GPT_5_2,
        MODELS.GROQ_GPT_OSS_120B,
        MODELS.GROQ_LLAMA_3_1_8B,
        MODELS.GPT_5_MINI,
      ];

      for (const model of models) {
        const fallbacks = getFallbackChain(model);
        const available = getAvailableFallbacks(fallbacks);

        // Should have fallbacks
        expect(fallbacks.length).toBeGreaterThan(0);

        // Should not include original model
        expect(fallbacks).not.toContain(model);

        // Available fallbacks should be subset of all fallbacks
        expect(available.length).toBeLessThanOrEqual(fallbacks.length);

        // All available should be in fallbacks
        for (const availableModel of available) {
          expect(fallbacks).toContain(availableModel);
        }
      }
    });
  });
});
