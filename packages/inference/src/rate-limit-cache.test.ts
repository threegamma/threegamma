import type Redis from "ioredis";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MODELS } from "./models";
import { createRateLimitCache, ModelRateLimitCache } from "./rate-limit-cache";

describe("ModelRateLimitCache", () => {
  describe("with Redis available", () => {
    let mockRedis: Partial<Redis>;
    let cache: ModelRateLimitCache;

    beforeEach(() => {
      mockRedis = {
        status: "ready",
        get: vi.fn().mockResolvedValue(null),
        setex: vi.fn().mockResolvedValue("OK"),
      };
      cache = new ModelRateLimitCache(mockRedis as Redis);
    });

    it("should return false when model is not rate limited", async () => {
      const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(isRateLimited).toBe(false);
      expect(mockRedis.get).toHaveBeenCalledWith(
        "rate-limited:llm-model:claude-sonnet-4-5-20250929",
      );
    });

    it("should return true when model is rate limited", async () => {
      mockRedis.get = vi.fn().mockResolvedValue("1");

      const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(isRateLimited).toBe(true);
      expect(mockRedis.get).toHaveBeenCalledWith(
        "rate-limited:llm-model:claude-sonnet-4-5-20250929",
      );
    });

    it("should mark model as rate limited with default TTL", async () => {
      await cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        "rate-limited:llm-model:claude-sonnet-4-5-20250929",
        60,
        "1",
      );
    });

    it("should mark model as rate limited with custom TTL", async () => {
      await cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET, 120);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        "rate-limited:llm-model:claude-sonnet-4-5-20250929",
        120,
        "1",
      );
    });

    it("should handle different models", async () => {
      await cache.markModelRateLimited(MODELS.GPT_5_MINI);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        "rate-limited:llm-model:openai/gpt-5-mini",
        60,
        "1",
      );
    });

    it("should return false if Redis is not ready", async () => {
      mockRedis.status = "connecting";

      const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(isRateLimited).toBe(false);
      expect(mockRedis.get).not.toHaveBeenCalled();
    });

    it("should not mark if Redis is not ready", async () => {
      mockRedis.status = "connecting";

      await cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(mockRedis.setex).not.toHaveBeenCalled();
    });

    it("should handle Redis errors gracefully for isModelRateLimited", async () => {
      mockRedis.get = vi.fn().mockRejectedValue(new Error("Redis connection error"));

      const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

      expect(isRateLimited).toBe(false);
    });

    it("should handle Redis errors gracefully for markModelRateLimited", async () => {
      mockRedis.setex = vi.fn().mockRejectedValue(new Error("Redis connection error"));

      // Should not throw
      await expect(cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET)).resolves.toBeUndefined();
    });
  });

  describe("without Redis (null redis)", () => {
    let cache: ModelRateLimitCache;

    beforeEach(() => {
      cache = new ModelRateLimitCache(null);
    });

    it("should always return false for isModelRateLimited", async () => {
      const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);
      expect(isRateLimited).toBe(false);
    });

    it("should silently do nothing for markModelRateLimited", async () => {
      // Should not throw
      await expect(cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET)).resolves.toBeUndefined();
    });
  });
});

describe("createRateLimitCache", () => {
  it("should create cache with null redis when no URL provided", async () => {
    const cache = createRateLimitCache(undefined);

    expect(cache).toBeInstanceOf(ModelRateLimitCache);
    // Verify it behaves like null object pattern
    await expect(cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET)).resolves.toBe(false);
  });

  // Note: Testing actual Redis connection would require integration tests
  // These unit tests verify the factory pattern works correctly
});

describe("Rate limit cache integration with retry", () => {
  let mockRedis: Partial<Redis>;
  let cache: ModelRateLimitCache;

  beforeEach(() => {
    mockRedis = {
      status: "ready",
      get: vi.fn().mockResolvedValue(null),
      setex: vi.fn().mockResolvedValue("OK"),
    };
    cache = new ModelRateLimitCache(mockRedis as Redis);
  });

  it("should cache rate limit status and skip cached models", async () => {
    // First, mark a model as rate limited
    await cache.markModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

    expect(mockRedis.setex).toHaveBeenCalledWith(
      "rate-limited:llm-model:claude-sonnet-4-5-20250929",
      60,
      "1",
    );

    // Then check if it's rate limited
    mockRedis.get = vi.fn().mockResolvedValue("1");
    const isRateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);

    expect(isRateLimited).toBe(true);
    expect(mockRedis.get).toHaveBeenCalledWith("rate-limited:llm-model:claude-sonnet-4-5-20250929");
  });

  it("should handle multiple models independently", async () => {
    // Mark one model as rate limited
    mockRedis.get = vi.fn().mockImplementation((key: string) => {
      if (key === "rate-limited:llm-model:claude-sonnet-4-5-20250929") {
        return Promise.resolve("1");
      }
      return Promise.resolve(null);
    });

    const isClaude4_5RateLimited = await cache.isModelRateLimited(MODELS.CLAUDE_4_5_SONNET);
    const isGPT5RateLimited = await cache.isModelRateLimited(MODELS.GPT_5_MINI);

    expect(isClaude4_5RateLimited).toBe(true);
    expect(isGPT5RateLimited).toBe(false);
  });
});
