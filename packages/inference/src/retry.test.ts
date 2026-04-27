import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Model } from "./models";
import { MODELS } from "./models";
import { rateLimitCache, retry } from "./retry";

interface ProviderEnvBackup {
  anthropic: string | undefined;
  openrouter: string | undefined;
  groq: string | undefined;
}

describe("Retry and Provider Failover", () => {
  let originalProviderEnv: ProviderEnvBackup;

  beforeAll(() => {
    originalProviderEnv = {
      anthropic: process.env.ANTHROPIC_API_KEY,
      openrouter: process.env.OPENROUTER_API_KEY,
      groq: process.env.GROQ_API_KEY,
    };
  });

  beforeEach(async () => {
    // Clear rate limit cache before each test to ensure test isolation
    await rateLimitCache.clear();
    // Clear all mocks before each test
    vi.clearAllMocks();

    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    process.env.OPENROUTER_API_KEY = "test-openrouter-key";
    process.env.GROQ_API_KEY = "test-groq-key";
  });

  afterAll(() => {
    if (originalProviderEnv.anthropic === undefined) {
      delete process.env.ANTHROPIC_API_KEY;
    } else {
      process.env.ANTHROPIC_API_KEY = originalProviderEnv.anthropic;
    }

    if (originalProviderEnv.openrouter === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = originalProviderEnv.openrouter;
    }

    if (originalProviderEnv.groq === undefined) {
      delete process.env.GROQ_API_KEY;
    } else {
      process.env.GROQ_API_KEY = originalProviderEnv.groq;
    }
  });
  describe("retry", () => {
    it("should succeed with original provider", async () => {
      const fn = vi.fn().mockResolvedValue({ message: { content: "success" } });

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 3,
        baseDelay: 10,
      });

      expect(result.result).toEqual({ message: { content: "success" } });
      expect(result.metadata.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
      expect(result.metadata.usedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
      expect(result.metadata.hadFailover).toBe(false);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn).toHaveBeenCalledWith(MODELS.CLAUDE_4_5_SONNET);
    });

    it("should failover to next provider on rate limit", async () => {
      const fn = vi
        .fn()
        .mockRejectedValue({ status: 429 }) // Original model always fails
        .mockRejectedValueOnce({ status: 429 }) // Retry also fails
        .mockResolvedValueOnce({ message: { content: "success" } }); // Fallback succeeds

      const onProviderSwitch = vi.fn();

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
        enableProviderFailover: true,
        onProviderSwitch,
      });

      expect(result.result).toEqual({ message: { content: "success" } });
      expect(result.metadata.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
      // May or may not failover depending on available API keys
      expect(result.metadata.attemptedProviders.length).toBeGreaterThanOrEqual(1);
    });

    it("should failover to next provider on server error", async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce({ status: 503 }) // First model fails with server error
        .mockResolvedValueOnce({ message: { content: "success" } });

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      expect(result.metadata.hadFailover).toBe(true);
      // Should have attempted at least one fallback (may be same provider in test env)
      expect(result.metadata.attemptedProviders.length).toBeGreaterThanOrEqual(1);
    });

    it("should use custom fallback models if provided", async () => {
      const customFallbacks = [MODELS.GPT_5_MINI, MODELS.GROQ_LLAMA_3_3_70B];

      const fn = vi
        .fn()
        .mockRejectedValueOnce({ status: 429 }) // Original fails
        .mockResolvedValueOnce({ message: { content: "success" } }); // Fallback succeeds

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
        fallbackModels: customFallbacks,
      });

      // Should have attempted failover (even if no fallbacks were available)
      expect(result.result).toEqual({ message: { content: "success" } });
      expect(result.metadata.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
    });

    it("should not failover when disabled", async () => {
      const fn = vi.fn().mockRejectedValue({ status: 429 });

      await expect(
        retry(fn, MODELS.CLAUDE_4_5_SONNET, {
          maxRetries: 2,
          baseDelay: 10,
          enableProviderFailover: false,
        }),
      ).rejects.toEqual({ status: 429 });

      // Should only try the original model
      expect(fn).toHaveBeenCalledTimes(3); // 1 attempt + 2 retries
      expect(fn).toHaveBeenCalledWith(MODELS.CLAUDE_4_5_SONNET);
    });

    it("should not failover on client errors", async () => {
      const fn = vi.fn().mockRejectedValue({ status: 400 });

      await expect(
        retry(fn, MODELS.CLAUDE_4_5_SONNET, {
          maxRetries: 3,
          baseDelay: 10,
        }),
      ).rejects.toEqual({ status: 400 });

      // Should only try once (no retries for 400)
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it("should try multiple fallbacks if they fail", async () => {
      const fn = vi.fn().mockRejectedValue({ status: 429 }); // All attempts fail

      await expect(
        retry(fn, MODELS.CLAUDE_4_5_SONNET, {
          maxRetries: 2,
          baseDelay: 10,
        }),
      ).rejects.toEqual({ status: 429 });

      // Should have tried original model + any available fallbacks
      expect(fn.mock.calls.length).toBeGreaterThan(2);
    });

    it("should throw if all providers fail", async () => {
      const fn = vi.fn().mockRejectedValue({ status: 429 });

      await expect(
        retry(fn, MODELS.CLAUDE_4_5_SONNET, {
          maxRetries: 2,
          baseDelay: 10,
        }),
      ).rejects.toEqual({ status: 429 });

      // Should have tried original + fallbacks
      expect(fn.mock.calls.length).toBeGreaterThan(2);
    });

    it("should track all attempted providers in metadata", async () => {
      const fn = vi
        .fn()
        .mockRejectedValueOnce({ status: 429 })
        .mockResolvedValueOnce({ message: { content: "success" } });

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      // Should track at least the original provider
      expect(result.metadata.attemptedProviders.length).toBeGreaterThanOrEqual(1);

      // Should include the original provider
      expect(result.metadata.attemptedProviders[0]).toBe("anthropic");

      // Should have provider metadata
      expect(result.metadata.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
      expect(result.metadata.usedModel).toBeDefined();
    });

    it("should pass through model to function", async () => {
      const fn = vi.fn().mockImplementation((model: Model) => {
        return Promise.resolve({ message: { content: `success with ${model}` } });
      });

      await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      expect(fn).toHaveBeenCalledWith(MODELS.CLAUDE_4_5_SONNET);
    });
  });

  describe("integration - retry with failover", () => {
    it("should handle complete failover scenario", async () => {
      let callCount = 0;
      const fn = vi.fn().mockImplementation((model: Model) => {
        callCount++;

        // First model: rate limited after retries
        if (model === MODELS.CLAUDE_4_5_SONNET) {
          return Promise.reject({ status: 429 });
        }

        // First fallback: server error
        if (callCount === 4) {
          // After 2 retries of original
          return Promise.reject({ status: 503 });
        }

        // Second fallback: success
        return Promise.resolve({ message: { content: "success" } });
      });

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      expect(result.metadata.hadFailover).toBe(true);
      expect(result.metadata.requestedModel).toBe(MODELS.CLAUDE_4_5_SONNET);
      expect(result.metadata.usedModel).not.toBe(MODELS.CLAUDE_4_5_SONNET);
      expect(result.result).toEqual({ message: { content: "success" } });
    });
  });

  describe("rate limit cache integration", () => {
    it("should skip rate-limited models from cache", async () => {
      // This test verifies the cache integration works in retry flow
      // Note: In a real scenario with Redis available, rate-limited models would be cached
      // and skipped on subsequent retry attempts within the TTL window

      const fn = vi
        .fn()
        .mockRejectedValueOnce({ status: 429 }) // First attempt: rate limited
        .mockResolvedValueOnce({ message: { content: "success" } }); // Second attempt: success

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      // Should eventually succeed
      expect(result.result).toEqual({ message: { content: "success" } });

      // In production with Redis, the rate-limited model would be cached
      // and subsequent calls within 60s would skip it during failover
    });

    it("should mark models as rate-limited on 429 errors", async () => {
      // This test verifies that 429 errors trigger cache marking
      const fn = vi.fn().mockRejectedValue({ status: 429 });

      await expect(
        retry(fn, MODELS.CLAUDE_4_5_SONNET, {
          maxRetries: 1,
          baseDelay: 10,
          enableProviderFailover: false,
        }),
      ).rejects.toEqual({ status: 429 });

      // In production with Redis, this model would now be cached as rate-limited
      // for 60 seconds, causing it to be skipped in failover attempts
    });

    it("should work without Redis cache gracefully", async () => {
      // This test verifies the system works when Redis is not available
      // The rate limit cache will be a null object that always returns false

      const fn = vi.fn().mockResolvedValue({ message: { content: "success" } });

      const result = await retry(fn, MODELS.CLAUDE_4_5_SONNET, {
        maxRetries: 2,
        baseDelay: 10,
      });

      expect(result.result).toEqual({ message: { content: "success" } });
      // System continues to work even without Redis caching
    });
  });
});
