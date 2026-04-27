import { createCompletion, MODELS, type Model } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { z } from "zod";
import type {
  DemonstrationEntropyConfig,
  LLMCallConfig,
  LLMManifest,
  LLMService,
  LLMTier,
} from "../../sdk/core/services";
import type { WorkerProgressEvent } from "../../worker/DenoPoolManager";
import { LoomServiceError, ServiceUnavailableError } from "./errors";

/**
 * Thrown when an LLM call fails after all retries.
 */
export class LLMCallError extends LoomServiceError {
  readonly errorType = "llm_failed" as const;

  constructor(
    readonly callId: string,
    readonly reason: string,
  ) {
    super(`LLM call "${callId}" failed: ${reason}`);
  }

  getDetails(): Record<string, unknown> {
    return {
      callId: this.callId,
      reason: this.reason,
    };
  }
}

/**
 * Map capability tiers to actual models.
 */
const TIER_MODELS: Record<LLMTier, Model> = {
  smart: MODELS.CLAUDE_4_6_OPUS,
  balanced: MODELS.CLAUDE_4_5_SONNET,
  fast: MODELS.CLAUDE_4_5_HAIKU,
};

/**
 * Retry configuration for LLM calls.
 */
interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 2,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
};

/**
 * Sleep for a given number of milliseconds.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Interpolate context variables into a prompt template.
 * Variables are in the format {{variableName}}.
 */
function interpolateTemplate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = context[key];
    if (value === undefined) {
      return `{{${key}}}`; // Leave unmatched variables as-is
    }
    if (typeof value === "object") {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  });
}

/** Tool name used for structured output */
const STRUCTURED_OUTPUT_TOOL = "output";

/**
 * Callback for progress updates during LLM call execution (retries, etc.).
 */
export type LLMProgressCallback = (event: WorkerProgressEvent) => void;

/**
 * Data emitted after each LLM call for persistence/logging.
 */
export interface LLMCallLogEntry {
  matchId: number;
  gameId: number;
  callId: string;
  tier: string;
  prompt: string;
  response: unknown | null;
  latencyMs: number;
  success: boolean;
  error: string | null;
  context: Record<string, unknown>;
}

/**
 * Callback invoked after each LLM call completes (success or failure).
 * Implementations typically persist to the loom_llm_calls table.
 */
export type LLMCallLogger = (entry: LLMCallLogEntry) => void;

/**
 * LLM service implementation using the inference package.
 *
 * Calls are defined in the game config's llm manifest.
 * Each call has a prompt template, schema, tier, and optional temperature.
 *
 * Supports automatic entropy injection via the `entropy` config on calls:
 * - `entropy.demonstrations`: Samples random examples from a pool and injects into prompt
 */
export class LLMServiceImpl implements LLMService {
  private llmManifest: LLMManifest;
  private retryConfig: RetryConfig;
  private progressCallback: LLMProgressCallback | null = null;
  private matchId: number;
  private gameId: number;
  private callLogger: LLMCallLogger;

  constructor(
    manifest: LLMManifest,
    matchId: number,
    gameId: number,
    callLogger: LLMCallLogger,
    retryConfig?: Partial<RetryConfig>,
  ) {
    this.llmManifest = manifest;
    this.matchId = matchId;
    this.gameId = gameId;
    this.callLogger = callLogger;
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Set a progress callback for the current action execution.
   * Called during retries to notify about retry attempts.
   * Should be set before call() and cleared after.
   */
  setProgressCallback(callback: LLMProgressCallback | null): void {
    this.progressCallback = callback;
  }

  /**
   * Inject entropy sources into the context based on call config.
   * Returns a new context with entropy variables added.
   */
  private injectEntropy(
    callId: string,
    callConfig: LLMCallConfig,
    context: Record<string, unknown>,
  ): Record<string, unknown> {
    const { entropy } = callConfig;
    if (!entropy) {
      return context;
    }

    const enrichedContext = { ...context };

    // Inject demonstrations if configured
    if (entropy.demonstrations) {
      const demoValue = this.sampleDemonstrations(callId, entropy.demonstrations);
      const variable = entropy.demonstrations.variable ?? "demonstrations";
      enrichedContext[variable] = demoValue;
    }

    return enrichedContext;
  }

  /**
   * Sample demonstrations from a pool and format them for injection.
   */
  private sampleDemonstrations(callId: string, config: DemonstrationEntropyConfig): string {
    const { pool: poolId, count, format = "- {demo}" } = config;

    // Look up the pool
    const pool = this.llmManifest.demonstrations?.[poolId];
    if (!pool) {
      const available = Object.keys(this.llmManifest.demonstrations ?? {}).join(", ") || "(none)";
      throw new Error(
        `Unknown demonstration pool "${poolId}" in call "${callId}". Available pools: ${available}`,
      );
    }

    const { items } = pool;
    if (items.length === 0) {
      logger.warn(`Demonstration pool "${poolId}" is empty`);
      return "";
    }

    // Sample from the pool
    const sampled = this.shuffleAndSample(items, Math.min(count, items.length));

    // Format each demonstration
    const formatted = sampled.map((demo) => format.replace("{demo}", demo));
    return formatted.join("\n");
  }

  /**
   * Shuffle and sample items from an array using Fisher-Yates shuffle.
   */
  private shuffleAndSample<T>(items: T[], count: number): T[] {
    const copy = [...items];

    // Fisher-Yates shuffle
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }

    return copy.slice(0, count);
  }

  async call<T>(callId: string, context: Record<string, unknown>): Promise<T> {
    const callConfig = this.llmManifest.calls[callId];
    if (!callConfig) {
      throw new LLMCallError(
        callId,
        `Unknown LLM call ID. Available calls: ${Object.keys(this.llmManifest.calls).join(", ")}`,
      );
    }

    const { prompt, schema, tier, temperature, description } = callConfig;

    // Map tier to actual model
    const model = TIER_MODELS[tier];

    // Convert Zod schema to JSON Schema for tool definition
    const jsonSchema = z.toJSONSchema(schema);

    // Build the tool for structured output
    const outputTool = {
      name: STRUCTURED_OUTPUT_TOOL,
      description: description || `Output for ${callId}`,
      parameters: jsonSchema as Record<string, unknown>,
    };

    let lastError: unknown;
    const startTime = Date.now();
    let interpolatedPrompt = "";

    // Retry loop - entropy is injected fresh on each attempt
    for (let attempt = 0; attempt < this.retryConfig.maxRetries; attempt++) {
      try {
        // Inject entropy sources fresh on each attempt for variety
        const enrichedContext = this.injectEntropy(callId, callConfig, context);

        // Log the call with context summary (only on first attempt)
        if (attempt === 0) {
          const contextSummary = Object.fromEntries(
            Object.entries(enrichedContext).map(([k, v]) => [
              k,
              typeof v === "string" ? (v.length > 50 ? `${v.slice(0, 50)}...` : v) : v,
            ]),
          );
          logger.info(`🎲 LLM call: ${callId}`, { tier, model, context: contextSummary });
        }

        // Interpolate context into prompt
        interpolatedPrompt = interpolateTemplate(prompt, enrichedContext);

        const response = await createCompletion({
          model,
          temperature: temperature ?? 0.3,
          messages: [
            {
              role: "system",
              content:
                "You are a helpful assistant. Use the provided tool to structure your response.",
            },
            { role: "user", content: interpolatedPrompt },
          ],
          tools: [outputTool],
          tool_choice: { type: "tool", name: STRUCTURED_OUTPUT_TOOL },
          retry: {
            maxRetries: 1,
            enableProviderFailover: true,
          },
        });

        // Extract result from tool call - guaranteed to be valid JSON
        const toolCall = response.message.tool_calls?.[0];
        if (!toolCall) {
          throw new Error("LLM did not return a tool call");
        }

        const parsed = JSON.parse(toolCall.function.arguments);

        // Validate with zod schema
        const validated = schema.parse(parsed);

        logger.info(`✅ LLM call "${callId}" succeeded`, { result: validated });

        this.callLogger({
          matchId: this.matchId,
          gameId: this.gameId,
          callId,
          tier,
          prompt: interpolatedPrompt,
          response: validated,
          latencyMs: Date.now() - startTime,
          success: true,
          error: null,
          context,
        });

        return validated as T;
      } catch (error) {
        lastError = error;

        const isLastAttempt = attempt === this.retryConfig.maxRetries - 1;
        const errorMessage = error instanceof Error ? error.message : String(error);

        if (isLastAttempt) {
          logger.error(
            `❌ LLM call "${callId}" failed after ${this.retryConfig.maxRetries} attempts`,
            {
              error: errorMessage,
            },
          );

          this.callLogger({
            matchId: this.matchId,
            gameId: this.gameId,
            callId,
            tier,
            prompt: interpolatedPrompt,
            response: null,
            latencyMs: Date.now() - startTime,
            success: false,
            error: errorMessage,
            context,
          });

          throw new LLMCallError(
            callId,
            `Failed after ${this.retryConfig.maxRetries} attempts: ${errorMessage}`,
          );
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
          this.retryConfig.maxDelayMs,
          this.retryConfig.baseDelayMs * 2 ** attempt,
        );

        logger.warn(
          `⚠️ LLM call "${callId}" attempt ${attempt + 1} failed, retrying in ${delay}ms`,
          {
            error: errorMessage,
          },
        );

        // Notify progress callback about retry
        this.progressCallback?.({
          stage: "llm_retry",
          callId,
          attempt: attempt + 2,
          maxAttempts: this.retryConfig.maxRetries,
          detail: `Retrying (attempt ${attempt + 2}/${this.retryConfig.maxRetries})...`,
        });

        await sleep(delay);
      }
    }

    throw lastError;
  }
}

/** No-op logger for contexts where persistence isn't needed (scripts, tests). */
export const noopCallLogger: LLMCallLogger = () => {};

/**
 * No-op LLM service that throws errors on any operation.
 * Used for games that don't need LLM (local-only testing).
 */
export const noopLLM: LLMService = {
  call<T>(_callId: string, _context: Record<string, unknown>): Promise<T> {
    throw new ServiceUnavailableError("llm", "LLM service not configured for local execution");
  },
};
