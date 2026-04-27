import type { LoomMessageRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import { ORPCError } from "@orpc/server";
import type Redis from "ioredis";

// Rate limit constants (tokens per time window)
const RATE_LIMIT_SESSION_MONTHLY = 40_000_000; // 40M total tokens per session per month
const RATE_LIMIT_USER_MONTHLY = 200_000_000; // 200M total tokens per user per month (5x session)
const RATE_LIMIT_USER_INPUT_PER_MINUTE = 1_000_000; // 1M input tokens per user per minute (burst limit)

export type RateLimitType = "session_monthly" | "user_monthly" | "user_per_minute";

export interface RateLimitExceeded {
  type: RateLimitType;
  limit: number;
  current: number;
  resetAt?: Date;
}

interface IpRateLimitParams {
  key: string;
  ip: string;
  limit: number;
  windowSeconds: number;
}

export class RateLimitService {
  constructor(
    private loomMessageRepository: LoomMessageRepository,
    private redis: Redis,
  ) {}

  /**
   * Check rate limits and throw ORPCError if exceeded.
   * Call this before processing user messages.
   */
  async checkRateLimits(params: {
    sessionId: number;
    userId: string;
    sessionTokenLimit?: number | null;
    userTokenLimit?: number | null;
  }): Promise<void> {
    const { sessionId, userId, sessionTokenLimit, userTokenLimit } = params;
    const now = new Date();

    const effectiveSessionLimit = sessionTokenLimit ?? RATE_LIMIT_SESSION_MONTHLY;
    const effectiveUserLimit = userTokenLimit ?? RATE_LIMIT_USER_MONTHLY;

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);

    const [sessionUsage, userMonthlyUsage, userMinuteUsage] = await Promise.all([
      this.loomMessageRepository.getSessionTokenUsage(sessionId, monthStart),
      this.loomMessageRepository.getUserTokenUsage(userId, monthStart),
      this.loomMessageRepository.getUserTokenUsage(userId, oneMinuteAgo),
    ]);

    logger.info("Rate limit check", {
      userId,
      sessionId,
      sessionTokenLimitOverride: sessionTokenLimit,
      userTokenLimitOverride: userTokenLimit,
      effectiveSessionLimit,
      effectiveUserLimit,
      sessionUsage: sessionUsage.totalTokens,
      userMonthlyUsage: userMonthlyUsage.totalTokens,
      userMinuteUsage: userMinuteUsage.inputTokens,
    });

    if (sessionUsage.totalTokens >= effectiveSessionLimit) {
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: "Session rate limit exceeded",
        data: {
          rateLimitExceeded: {
            type: "session_monthly",
            limit: effectiveSessionLimit,
            current: sessionUsage.totalTokens,
            resetAt: nextMonth,
          } satisfies RateLimitExceeded,
        },
      });
    }

    if (userMonthlyUsage.totalTokens >= effectiveUserLimit) {
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: "Monthly rate limit exceeded",
        data: {
          rateLimitExceeded: {
            type: "user_monthly",
            limit: effectiveUserLimit,
            current: userMonthlyUsage.totalTokens,
            resetAt: nextMonth,
          } satisfies RateLimitExceeded,
        },
      });
    }

    if (userMinuteUsage.inputTokens >= RATE_LIMIT_USER_INPUT_PER_MINUTE) {
      const resetAt = new Date(now.getTime() + 60 * 1000);
      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: "Rate limit exceeded, please wait a moment",
        data: {
          rateLimitExceeded: {
            type: "user_per_minute",
            limit: RATE_LIMIT_USER_INPUT_PER_MINUTE,
            current: userMinuteUsage.inputTokens,
            resetAt,
          } satisfies RateLimitExceeded,
        },
      });
    }
  }

  async checkIpRateLimit(params: IpRateLimitParams): Promise<void> {
    const { key, ip, limit, windowSeconds } = params;
    const rateLimitKey = `ratelimit:${key}:${ip}`;

    const current = await this.redis.incr(rateLimitKey);
    if (current === 1) {
      await this.redis.expire(rateLimitKey, windowSeconds);
    }

    if (current > limit) {
      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: "Rate limit exceeded. Please wait before trying again.",
      });
    }
  }
}
