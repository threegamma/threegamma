import { logger } from "@fifth-door/logger";
import type Redis from "ioredis";
import { Redis as RedisClient } from "ioredis";
import type { Model } from "./models";

const KEY_PREFIX = "rate-limited:llm-model:";

export class ModelRateLimitCache {
  constructor(private redis: Redis | null) {}

  async isModelRateLimited(model: Model): Promise<boolean> {
    if (!this.redis) return false;

    try {
      if (this.redis.status !== "ready" && this.redis.status !== "connect") {
        return false;
      }

      const key = `${KEY_PREFIX}${model}`;
      const result = await this.redis.get(key);
      return result !== null;
    } catch {
      return false;
    }
  }

  async markModelRateLimited(model: Model, ttlSeconds = 60): Promise<void> {
    if (!this.redis) return;

    try {
      if (this.redis.status !== "ready" && this.redis.status !== "connect") {
        return;
      }

      const key = `${KEY_PREFIX}${model}`;
      await this.redis.setex(key, ttlSeconds, "1");
      logger.info(`🔒 Marking ${model} as rate-limited for ${ttlSeconds}s`);
    } catch {
      // Silently fail - don't spam logs with Redis errors
    }
  }

  async clear(): Promise<void> {
    if (!this.redis) return;

    try {
      if (this.redis.status !== "ready" && this.redis.status !== "connect") {
        return;
      }

      const keys = await this.redis.keys(`${KEY_PREFIX}*`);
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch {
      // Silently fail - don't spam logs with Redis errors
    }
  }
}

export function createRateLimitCache(redisUrl?: string): ModelRateLimitCache {
  if (!redisUrl) {
    return new ModelRateLimitCache(null);
  }

  try {
    const redis = new RedisClient(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: false,
    });

    redis.on("error", (error: Error) => {
      logger.warn("Redis connection error for rate limit caching:", error.message);
    });

    redis.on("close", () => {
      logger.warn("Redis connection closed for rate limit caching");
    });

    return new ModelRateLimitCache(redis);
  } catch (error) {
    logger.warn("Failed to initialize Redis for rate limit caching:", error);
    return new ModelRateLimitCache(null);
  }
}
