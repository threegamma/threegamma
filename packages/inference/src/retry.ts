import { logger } from "@fifth-door/logger";
import { getProviderFromModel, type Model } from "./models";
import {
  getAvailableFallbacks,
  getFallbackChain,
  shouldTriggerFailover,
} from "./provider-fallback";
import { createRateLimitCache } from "./rate-limit-cache";
import type { RetryOptions } from "./types";

// Create rate limit cache if Redis is available
const rateLimitCache = createRateLimitCache(process.env.REDIS_URL);

// Export for testing
export { rateLimitCache };

export interface RetryWithBackoffOptions {
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;
  /** Base delay in milliseconds (default: 2000) */
  baseDelay?: number;
  /** Maximum delay in milliseconds (default: 30000) */
  maxDelay?: number;
  /** Whether to retry on network/timeout errors (default: true) */
  retryNetworkErrors?: boolean;
  /** Context string for logging (default: "request") */
  context?: string;
  /** Callback invoked on each retry attempt */
  onRetryAttempt?: (
    attempt: number,
    maxRetries: number,
    delay: number,
    error: unknown,
  ) => void | Promise<void>;
}

interface ErrorWithStatus {
  status?: number;
  headers?: Record<string, string>;
  retryAfter?: number;
  code?: string;
  message?: string;
  type?: string;
  cause?: { code?: string; message?: string };
}

/**
 * Check if an error is a retryable rate limit, overload, or network error.
 */
export function isRetryableError(error: unknown, retryNetworkErrors = true): boolean {
  const errorWithStatus = error as ErrorWithStatus;

  // Rate limit (429)
  const isRateLimit = errorWithStatus?.status === 429;

  // Overloaded errors (transient server condition)
  const message = errorWithStatus?.message?.toLowerCase() ?? "";
  const isOverloaded =
    errorWithStatus?.status === 529 ||
    errorWithStatus?.type === "overloaded_error" ||
    message.includes("overloaded") ||
    message.includes("resource_exhausted") ||
    message.includes("resource exhausted");

  // Network errors
  const causeCode = errorWithStatus?.cause?.code;
  const isNetworkError =
    errorWithStatus?.code === "ECONNRESET" ||
    errorWithStatus?.code === "ETIMEDOUT" ||
    errorWithStatus?.code === "ENOTFOUND" ||
    errorWithStatus?.code === "ECONNREFUSED" ||
    errorWithStatus?.code === "UND_ERR_SOCKET" ||
    causeCode === "UND_ERR_SOCKET" ||
    causeCode === "ECONNRESET" ||
    causeCode === "ETIMEDOUT" ||
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("network") ||
    message.includes("connection error");

  // Gemini spurious MAX_TOKENS truncation (response cut short despite ample token budget)
  // https://www.google.com/search?q=gemini+structured+output+mode+truncating&oq=gemini+structured+output+mode+truncating
  const isTruncated = message.includes("finishreason: max_tokens");

  return isRateLimit || isOverloaded || isTruncated || (retryNetworkErrors && isNetworkError);
}

/**
 * Calculate retry delay from error headers or exponential backoff.
 */
export function calculateRetryDelay(
  error: unknown,
  attempt: number,
  baseDelay: number,
  maxDelay: number,
): number {
  const errorWithStatus = error as ErrorWithStatus;

  // Check for retry-after header
  const retryAfter =
    errorWithStatus?.headers?.["retry-after"] ||
    errorWithStatus?.headers?.["x-ratelimit-reset"] ||
    errorWithStatus?.headers?.["ratelimit-reset"] ||
    errorWithStatus?.retryAfter;

  if (retryAfter) {
    const retryValue = parseInt(String(retryAfter), 10);
    if (retryValue > Date.now() / 1000) {
      // Unix timestamp
      return retryValue * 1000 - Date.now();
    }
    // Seconds to wait
    return retryValue * 1000;
  }

  // Exponential backoff with jitter
  const exponentialDelay = baseDelay * 2 ** attempt;
  const jitter = Math.random() * 0.3 * exponentialDelay; // Add up to 30% jitter
  return Math.min(maxDelay, exponentialDelay + jitter);
}

/**
 * Generic retry with exponential backoff.
 * Handles 429 rate limits, RESOURCE_EXHAUSTED errors, overloaded servers, and network errors.
 * Per Google's recommendation: https://cloud.google.com/vertex-ai/generative-ai/docs/standard-paygo#resource-exhaustion
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryWithBackoffOptions = {},
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelay = 2_000,
    maxDelay = 30_000,
    retryNetworkErrors = true,
    context = "request",
    onRetryAttempt,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;

      const isLastAttempt = attempt === maxRetries;
      const shouldRetry = isRetryableError(error, retryNetworkErrors);

      if (!shouldRetry || isLastAttempt) {
        throw error;
      }

      const delay = calculateRetryDelay(error, attempt, baseDelay, maxDelay);
      const errorMessage = error instanceof Error ? error.message : String(error);

      if (onRetryAttempt) {
        try {
          await onRetryAttempt(attempt + 1, maxRetries, delay, error);
        } catch (e) {
          logger.error("Error in onRetryAttempt callback:", e);
        }
      }

      logger.warn(`⚠️ [${context}] Retryable error: ${errorMessage}`);
      logger.info(
        `🔄 [${context}] Retry ${attempt + 1}/${maxRetries}: waiting ${Math.round(delay / 1000)}s before next attempt...`,
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// Helper function to run a function with logging to show the request is still running during execution
async function executeWithLogging<T>(
  fn: () => Promise<T>,
  context: string = "LLM request",
): Promise<T> {
  const startTime = Date.now();
  const logInterval = 30_000; // 30 seconds
  let nextLogTime = logInterval;
  let progressTimer: NodeJS.Timeout | null = null;
  let isComplete = false;

  logger.info(`🤖 Starting ${context}...`);

  // Start progress logging timer
  const startProgressLogging = () => {
    progressTimer = setInterval(() => {
      if (isComplete) {
        if (progressTimer) clearInterval(progressTimer);
        return;
      }

      const elapsed = Date.now() - startTime;
      if (elapsed >= nextLogTime) {
        const elapsedSeconds = Math.round(elapsed / 1000);
        logger.info(`⏳ ${context} still running... ${elapsedSeconds}s elapsed`);
        nextLogTime += logInterval;
      }
    }, 1000);
  };

  try {
    startProgressLogging();
    const result = await fn();
    isComplete = true;

    if (progressTimer) clearInterval(progressTimer);

    const duration = Date.now() - startTime;
    logger.info(`✅ ${context} completed in ${Math.round(duration / 1000)}s`);

    return result;
  } catch (error) {
    isComplete = true;

    if (progressTimer) clearInterval(progressTimer);

    const duration = Date.now() - startTime;
    logger.error(`❌ ${context} failed after ${Math.round(duration / 1000)}s, error: ${error}`);

    throw error;
  }
}

/**
 * Unified retry and provider failover function.
 * Handles both retrying the same provider and failing over to alternative providers in a single loop.
 */
export async function retry<T>(
  fn: (model: Model) => Promise<T>,
  originalModel: Model,
  options: RetryOptions = {},
): Promise<{
  result: T;
  metadata: {
    requestedModel: Model;
    usedModel: Model;
    hadFailover: boolean;
    attemptedProviders: string[];
  };
}> {
  const {
    enableProviderFailover = true,
    fallbackModels,
    onProviderSwitch,
    maxRetries = 3,
    baseDelay = 2_000,
    maxDelay = 30_000,
    retryNetworkErrors = true,
    onRetryAttempt,
  } = options;

  const attemptedProviders: string[] = [];
  const originalProvider = getProviderFromModel(originalModel);

  // Build the list of models to try (original + fallbacks)
  const modelsToTry: Model[] = [originalModel];
  if (enableProviderFailover) {
    const fallbackChain = fallbackModels || getFallbackChain(originalModel);
    const availableFallbacks = getAvailableFallbacks(fallbackChain);
    modelsToTry.push(...availableFallbacks);
  }

  let lastError: unknown;
  let notifiedFailover = false;
  let attemptedAnyModel = false;

  // Try each model in sequence
  for (let modelIndex = 0; modelIndex < modelsToTry.length; modelIndex++) {
    const currentModel = modelsToTry[modelIndex];
    const currentProvider = getProviderFromModel(currentModel);
    const isOriginal = modelIndex === 0;
    const retriesForThisModel = isOriginal ? maxRetries : Math.max(2, Math.floor(maxRetries / 2));

    // Check if model is rate limited (from cache)
    const isRateLimited = await rateLimitCache.isModelRateLimited(currentModel);
    if (isRateLimited) {
      logger.info(`⏭️ Skipping ${currentModel} - rate limited (cached)`);
      continue; // Skip to next model
    }

    // Mark that we attempted at least one model
    attemptedAnyModel = true;

    // Track provider attempt
    if (!attemptedProviders.includes(currentProvider)) {
      attemptedProviders.push(currentProvider);
    }

    // Log failover if switching providers
    if (!isOriginal && !notifiedFailover) {
      logger.warn(
        `⚠️ Primary provider ${originalProvider} (${originalModel}) failed, attempting failover...`,
      );
      logger.info(
        `🔄 Will try ${modelsToTry.length - 1} fallback models: ${modelsToTry.slice(1).join(", ")}`,
      );
      notifiedFailover = true;
    }

    if (!isOriginal) {
      logger.info(`🔄 Attempting fallback to ${currentProvider} (${currentModel})...`);

      // Notify about provider switch
      if (onProviderSwitch) {
        try {
          onProviderSwitch(
            originalModel,
            currentModel,
            `Primary provider ${originalProvider} failed`,
          );
        } catch (e) {
          logger.error("Error in onProviderSwitch callback:", e);
        }
      }
    }

    // Retry loop for this specific model (attempt <= retries: maxRetries=0 means 1 attempt)
    for (let attempt = 0; attempt <= retriesForThisModel; attempt++) {
      try {
        const attemptContext =
          attempt === 0
            ? `LLM request with ${currentModel}`
            : `LLM request with ${currentModel} (retry ${attempt}/${retriesForThisModel})`;

        const result = await executeWithLogging(() => fn(currentModel), attemptContext);

        // Success! Log if we used a fallback
        if (!isOriginal) {
          logger.info(`✅ Successfully failed over to ${currentProvider} (${currentModel})`);
        }

        return {
          result,
          metadata: {
            requestedModel: originalModel,
            usedModel: currentModel,
            hadFailover: !isOriginal,
            attemptedProviders,
          },
        };
      } catch (error: unknown) {
        lastError = error;

        const errorWithStatus = error as ErrorWithStatus;

        // Check if this is a rate limit (for caching)
        const isRateLimit = errorWithStatus?.status === 429;
        if (isRateLimit) {
          await rateLimitCache.markModelRateLimited(currentModel);
        }

        const shouldRetry = isRetryableError(error, retryNetworkErrors);
        const isLastAttempt = attempt === retriesForThisModel;

        // If not retryable or last attempt, break out of retry loop
        if (!shouldRetry || isLastAttempt) {
          // Check if we should try failover to next provider
          const shouldFailoverToNext = enableProviderFailover && shouldTriggerFailover(error);
          const hasMoreProviders = modelIndex < modelsToTry.length - 1;

          if (shouldFailoverToNext && hasMoreProviders) {
            // Move to next provider
            if (!isOriginal) {
              logger.warn(
                `⚠️ Fallback ${currentProvider} (${currentModel}) also failed:`,
                errorWithStatus instanceof Error
                  ? errorWithStatus.message
                  : String(errorWithStatus),
              );
            }
            break; // Break retry loop to try next provider
          }

          // No more providers or not a failover-worthy error
          throw error;
        }

        // Calculate retry delay using shared utility
        const delay = calculateRetryDelay(error, attempt, baseDelay, maxDelay);

        if (onRetryAttempt) {
          try {
            await onRetryAttempt(attempt, retriesForThisModel, delay, error);
          } catch (e) {
            logger.error("Error in onRetryAttempt callback:", e);
          }
        }

        logger.info(
          `🔄 Retry ${attempt + 1}/${retriesForThisModel} for ${currentModel}: waiting ${Math.round(delay / 1000)}s before next attempt`,
          { reason: error instanceof Error ? error.message : String(error) },
        );

        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  // All providers exhausted
  if (!attemptedAnyModel) {
    const error = new Error(
      `All ${modelsToTry.length} models are rate-limited (cached). No providers available to try.`,
    );
    logger.error(`❌ ${error.message}`);
    throw error;
  }

  const errorMsg = lastError instanceof Error ? lastError.message : String(lastError);
  logger.error(`❌ All ${attemptedProviders.length} providers failed`, {
    error: errorMsg,
    model: originalModel,
    attemptedProviders,
  });
  throw lastError;
}
