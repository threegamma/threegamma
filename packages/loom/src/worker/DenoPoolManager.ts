/**
 * Deno pool manager that replaces WorkerPoolManager.
 * Manages communication with a Deno sidecar process for sandboxed game execution.
 */

import * as fs from "node:fs";
import { logger } from "@fifth-door/logger";
import type { GameEvent } from "@fifth-door/loom-events";
import { captureDenoExecutionEvent } from "@fifth-door/utils";
import * as Sentry from "@sentry/node";
import { isLoomServiceError, type ServiceErrorType } from "../runtime/services/errors";
import type { DateService } from "../sdk/core/services/DateService";
import type { EffectManifest, EffectService } from "../sdk/core/services/EffectService";
import type { EmbeddingService } from "../sdk/core/services/EmbeddingService";
import type { ImageService } from "../sdk/core/services/ImageService";
import type { RandomService } from "../sdk/core/services/RandomService";
import type { TopicService } from "../sdk/core/services/TopicService";
import type { WordService } from "../sdk/core/services/WordService";
import { DenoSocketClient } from "./DenoSocketClient";
import { contentMethods } from "./services/content";
import { dateMethods } from "./services/date";
import { effectsMethods } from "./services/effects";
import { embeddingsMethods } from "./services/embeddings";
import { eventsMethods } from "./services/events";
import { imagesMethods } from "./services/images";
import { llmMethods } from "./services/llm";
import { playerContentMethods } from "./services/playerContent";
import { randomMethods } from "./services/random";
import { topicsMethods } from "./services/topics";
import { dispatchMethod, type ServiceCallContext } from "./services/types";
import { votingMethods } from "./services/voting";
import { wordsMethods } from "./services/words";

/**
 * Serializable service context for Deno communication.
 * All services are proxied via CommandSerializer, this contains
 * only configuration needed by the proxy layer.
 */
export interface SerializedServiceContext {
  /** Effect manifest for the effect service */
  effects: { manifest: EffectManifest };
}

/**
 * Log an error with proper serialization and capture it in Sentry.
 */
function captureDenoError(
  message: string,
  error: unknown,
  tag: string,
  extra: Record<string, unknown> = {},
): void {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;
  logger.error(message, { errorMessage, errorStack, ...extra });
  Sentry.captureException(error, {
    tags: { denoPool: tag },
    extra,
  });
}

/**
 * Deno pool configuration.
 */
export interface DenoPoolConfig {
  /** Socket path for Unix socket communication */
  socketPath: string;

  /** Action execution timeout in milliseconds */
  actionTimeoutMs: number;

  /** Timeout for Deno ready signal in milliseconds */
  readyTimeoutMs: number;

  /** Maximum consecutive failures before circuit breaker triggers */
  maxConsecutiveFailures: number;

  /** Circuit breaker cooldown in milliseconds */
  circuitBreakerCooldownMs: number;
}

/**
 * Default Deno pool configuration.
 */
export const DEFAULT_DENO_POOL_CONFIG: DenoPoolConfig = {
  socketPath:
    process.env.LOOM_SOCKET_PATH || `/tmp/loom-deno-worker-${process.env.PORT || "4444"}.sock`,
  actionTimeoutMs: 90_000,
  readyTimeoutMs: 10000,
  maxConsecutiveFailures: 10,
  circuitBreakerCooldownMs: 30000,
};

/**
 * Progress event emitted during execution.
 * Discriminated union on `stage` so consumers get type-narrowing for free.
 */
export type WorkerProgressEvent =
  | {
      stage: "llm_call";
      callId: string;
    }
  | {
      stage: "llm_retry";
      callId: string;
      /** Upcoming attempt number (1-indexed) */
      attempt: number;
      /** Total attempts configured */
      maxAttempts: number;
      /** Human-readable detail */
      detail?: string | undefined;
    }
  | {
      stage: "service_call";
      callId: string;
      detail?: string | undefined;
    };

/**
 * Request for execution.
 */
export interface WorkerRequest {
  bundlePath: string;
  action: "onCreate" | "onAction" | "onResign" | "getClientStateAndActions";
  currentPhase?: string;
  serializedState?: Record<string, unknown>;
  isComplete?: boolean;
  args: Record<string, unknown>;
  services: SerializedServiceContext;
  actualServices: {
    content: {
      get: (type: string, key?: string) => Promise<unknown>;
      require: (type: string, key?: string) => Promise<unknown>;
      set: (type: string, data: unknown) => Promise<void>;
      setKeyed: (type: string, key: string, data: unknown) => Promise<void>;
      list: (type: string) => Promise<unknown[]>;
      delete: (type: string, key?: string) => Promise<boolean>;
    };
    playerContent: {
      get: (playerId: string, type: string, key?: string) => Promise<unknown>;
      set: (playerId: string, type: string, data: unknown) => Promise<void>;
      setKeyed: (playerId: string, type: string, key: string, data: unknown) => Promise<void>;
      list: (playerId: string, type: string) => Promise<unknown[]>;
      delete: (playerId: string, type: string, key?: string) => Promise<boolean>;
    };
    llm: { call: (callId: string, context: Record<string, unknown>) => Promise<unknown> };
    events: { emit: (event: GameEvent) => void };
    words: WordService;
    random: RandomService;
    topics: TopicService;
    date: DateService;
    effects: EffectService;
    embeddings: EmbeddingService;
    images: ImageService;
    voting: {
      vote: (playerId: string, key: string, optionId: string) => Promise<void>;
      getVote: (playerId: string, key: string) => Promise<string | null>;
      tally: (key: string, options?: { matchOnly?: boolean }) => Promise<Record<string, number>>;
    };
  };
  onProgress?: (event: WorkerProgressEvent) => void;
}

/**
 * Result from execution.
 */
export interface WorkerResult {
  success: boolean;
  result?: unknown;
  /** Events emitted during execution (collected locally in Deno, returned with result) */
  events?: GameEvent[];
  error?: {
    message: string;
    stack?: string;
    errorType?: ServiceErrorType | "unknown";
    details?: Record<string, unknown>;
  };
  stats: {
    executionTimeMs: number;
    memoryMb: number;
    // Latency breakdown (all in ms)
    queueWaitMs?: number;
    bundleLoadMs?: number;
    serviceCallMs?: number;
    serviceCallCount?: number;
  };
}

/**
 * Service call parameters from Deno (CommandSerializer).
 */
interface ServiceCallParams {
  callId: string;
  parentRequestId: string;
  sdkVersion: string;
  service:
    | "content"
    | "playerContent"
    | "llm"
    | "events"
    | "words"
    | "random"
    | "topics"
    | "date"
    | "effects"
    | "embeddings"
    | "images"
    | "voting";
  method: string;
  args: unknown[];
  context?: Record<string, unknown>;
}

/** Health check interval in milliseconds */
const HEALTH_CHECK_INTERVAL_MS = 5000;

/** Number of consecutive health check failures before triggering fatal error */
const HEALTH_CHECK_FAILURE_THRESHOLD = 3;

/** Socket connect retry configuration */
const SOCKET_CONNECT_MAX_ATTEMPTS = 5;
const SOCKET_CONNECT_INITIAL_DELAY_MS = 500;

/**
 * Callback invoked when the Deno sidecar becomes unreachable.
 * The API should use this to crash and let s6 restart both services.
 */
export type FatalErrorCallback = (error: Error) => void;

/**
 * Manager for Deno sidecar process.
 * Provides the same interface as WorkerPoolManager but uses Deno for execution.
 *
 * The Deno sidecar now manages an internal pool of Web Workers with game affinity,
 * so bundle loading is handled automatically by the pool.
 */
export class DenoPoolManager {
  private config: DenoPoolConfig;
  private client: DenoSocketClient;
  private shutdownFlag = false;
  private consecutiveFailures = 0;
  private lastFailureTime: number | null = null;
  private pendingRequests = new Map<string, WorkerRequest>();
  private executionIdCounter = 0;
  private ready = false;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private healthCheckFailures = 0;
  private onFatalError: FatalErrorCallback | null = null;

  constructor(config: Partial<DenoPoolConfig> = {}) {
    this.config = { ...DEFAULT_DENO_POOL_CONFIG, ...config };
    this.client = new DenoSocketClient();

    // Set up handlers
    this.client.setNotificationHandler((method, params) => {
      this.handleNotification(method, params);
    });

    this.client.setRequestHandler(async (method, params) => {
      return await this.handleServiceCall(method, params);
    });

    logger.debug("DenoPoolManager initialized", {
      config: {
        socketPath: this.config.socketPath,
        actionTimeoutMs: this.config.actionTimeoutMs,
      },
    });
  }

  /**
   * Start the Deno pool.
   */
  async start(): Promise<void> {
    logger.debug("Starting Deno pool");

    // Reset failure counters
    this.consecutiveFailures = 0;
    this.lastFailureTime = null;

    // Wait for sidecar socket and retry through stale-socket startup races.
    await this.connectToSocketWithRetry();

    // Wait for ready signal
    await this.waitForReady();

    logger.debug("Deno pool started");
  }

  /**
   * Set callback for fatal errors (Deno sidecar unreachable).
   * The API should use this to crash and let s6 restart both services.
   */
  setFatalErrorCallback(callback: FatalErrorCallback): void {
    this.onFatalError = callback;
  }

  /**
   * Start periodic health checks.
   * If the Deno sidecar becomes unreachable, triggers the fatal error callback.
   */
  startHealthMonitor(): void {
    if (this.healthCheckInterval) {
      return; // Already running
    }

    logger.debug("Starting Deno health monitor");
    this.healthCheckFailures = 0;

    this.healthCheckInterval = setInterval(async () => {
      if (this.shutdownFlag) {
        return;
      }

      try {
        if (!this.client.isConnected()) {
          throw new Error("Not connected to Deno sidecar");
        }

        // Send ping and wait for pong
        const result = await this.client.sendRequest<{ pong: boolean }>("ping", {});
        if (!result.pong) {
          throw new Error("Invalid ping response from Deno");
        }

        // Reset failure counter on success
        this.healthCheckFailures = 0;
      } catch (error) {
        this.healthCheckFailures++;
        logger.warn("Deno health check failed", {
          failures: this.healthCheckFailures,
          threshold: HEALTH_CHECK_FAILURE_THRESHOLD,
          error: error instanceof Error ? error.message : String(error),
        });

        if (this.healthCheckFailures >= HEALTH_CHECK_FAILURE_THRESHOLD) {
          const fatalError = new Error(
            `Deno sidecar unreachable after ${this.healthCheckFailures} health check failures`,
          );
          logger.error("Deno sidecar unreachable - triggering fatal error", {
            failures: this.healthCheckFailures,
          });

          this.stopHealthMonitor();

          if (this.onFatalError) {
            this.onFatalError(fatalError);
          }
        }
      }
    }, HEALTH_CHECK_INTERVAL_MS);
  }

  /**
   * Stop periodic health checks.
   */
  stopHealthMonitor(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
      logger.debug("Stopped Deno health monitor");
    }
  }

  /**
   * Execute action in Deno.
   */
  async executeAction(request: WorkerRequest): Promise<WorkerResult> {
    if (this.shutdownFlag) {
      throw new Error("Deno pool is shutting down");
    }

    // Check circuit breaker
    if (this.consecutiveFailures >= this.config.maxConsecutiveFailures) {
      const timeSinceLastFailure = this.lastFailureTime
        ? Date.now() - this.lastFailureTime
        : Infinity;

      if (timeSinceLastFailure < this.config.circuitBreakerCooldownMs) {
        throw new Error(
          `Deno pool circuit breaker triggered: ${this.consecutiveFailures} consecutive failures`,
        );
      }

      // Cooldown expired, reset
      logger.info("Circuit breaker cooldown expired, resetting");
      this.consecutiveFailures = 0;
      this.lastFailureTime = null;
    }

    // Wait for connection if reconnecting
    if (!this.client.isConnected()) {
      logger.info("Waiting for Deno sidecar connection...");
      try {
        await this.client.waitForConnection(5000);
      } catch (error) {
        logger.error("Failed to wait for Deno connection", {
          error: error instanceof Error ? error.message : String(error),
        });
        return {
          success: false,
          error: {
            message: "Deno sidecar connection unavailable",
          },
          stats: {
            executionTimeMs: 0,
            memoryMb: 0,
          },
        };
      }
    }

    // Generate unique execution ID for this request
    this.executionIdCounter++;
    const executionId = `exec-${this.executionIdCounter}-${Date.now()}`;

    // Store request by execution ID for service call routing
    this.pendingRequests.set(executionId, request);

    // Track total round-trip time
    const roundTripStart = Date.now();

    try {
      // Execute action with timeout
      // The Deno pool handles bundle loading internally with game affinity
      const result = await Promise.race([
        this.client.sendRequest<WorkerResult>("execute", {
          executionId,
          bundlePath: request.bundlePath,
          action: request.action,
          currentPhase: request.currentPhase,
          serializedState: request.serializedState,
          isComplete: request.isComplete,
          args: request.args,
          services: request.services,
        }),
        this.createTimeout(request.action),
      ]);

      const totalRoundTripMs = Date.now() - roundTripStart;

      // Reset failure counter and reconnect attempts on success
      if (result.success) {
        this.consecutiveFailures = 0;
        this.client.resetReconnectAttempts();
      }

      // Fire PostHog event (non-blocking)
      captureDenoExecutionEvent({
        action: request.action,
        gameSlug: this.extractGameSlug(request.bundlePath),
        success: result.success,
        executionTimeMs: result.stats.executionTimeMs,
        queueWaitMs: result.stats.queueWaitMs,
        bundleLoadMs: result.stats.bundleLoadMs,
        serviceCallMs: result.stats.serviceCallMs,
        serviceCallCount: result.stats.serviceCallCount,
        totalRoundTripMs,
      });

      return result;
    } catch (error) {
      this.consecutiveFailures++;
      this.lastFailureTime = Date.now();

      captureDenoError("Deno execution failed", error, "execute-action", {
        action: request.action,
        bundlePath: request.bundlePath,
        consecutiveFailures: this.consecutiveFailures,
      });

      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        },
        stats: {
          executionTimeMs: 0,
          memoryMb: 0,
        },
      };
    } finally {
      this.pendingRequests.delete(executionId);
    }
  }

  /**
   * Shutdown the Deno pool.
   */
  async shutdown(options?: { shutdownWorker?: boolean }): Promise<void> {
    this.shutdownFlag = true;
    logger.debug("Shutting down Deno pool");

    // Stop health monitor
    this.stopHealthMonitor();

    if (options?.shutdownWorker) {
      try {
        await this.client.sendRequest("shutdown", {});
      } catch {
        // Ignore errors during shutdown
      }
    }

    // Close socket
    this.client.close();

    logger.debug("Deno pool shutdown complete");
  }

  /**
   * Get pool statistics.
   */
  getStats(): {
    connected: boolean;
    ready: boolean;
    consecutiveFailures: number;
  } {
    return {
      connected: this.client.isConnected(),
      ready: this.ready,
      consecutiveFailures: this.consecutiveFailures,
    };
  }

  /**
   * Extract game slug from bundle path for analytics.
   * Example: "/path/to/packages/loom/src/games/wordle/index.ts" -> "wordle"
   */
  private extractGameSlug(bundlePath: string): string | undefined {
    // Match games directory pattern
    const gamesMatch = bundlePath.match(/\/games\/([^/]+)\//);
    if (gamesMatch) {
      return gamesMatch[1];
    }
    // Match compiled bundle pattern (e.g., /tmp/game-123.ts)
    const compiledMatch = bundlePath.match(/\/game-(\d+)\.ts$/);
    if (compiledMatch) {
      return `compiled-${compiledMatch[1]}`;
    }
    return undefined;
  }

  /**
   * Get detailed pool statistics from Deno worker pool.
   */
  async getPoolStats(): Promise<unknown> {
    if (!this.client.isConnected()) {
      return null;
    }
    try {
      return await this.client.sendRequest("poolStats", {});
    } catch {
      return null;
    }
  }

  /**
   * Pre-warm workers with a bundle to eliminate cold start latency.
   * Call this when a game/match starts to ensure workers are ready.
   */
  async warmBundle(bundlePath: string): Promise<{ workersWarmed: number }> {
    if (!this.client.isConnected()) {
      logger.warn("Cannot warm bundle: not connected to Deno sidecar");
      return { workersWarmed: 0 };
    }
    try {
      const result = await this.client.sendRequest<{ workersWarmed: number }>("warmBundle", {
        bundlePath,
      });
      logger.info("Bundle warmed", { bundlePath, workersWarmed: result.workersWarmed });
      return result;
    } catch (error) {
      logger.error("Failed to warm bundle", {
        bundlePath,
        error: error instanceof Error ? error.message : String(error),
      });
      return { workersWarmed: 0 };
    }
  }

  /**
   * Wait for the Unix socket to exist and accept connections.
   * Handles stale socket files left behind during process restarts.
   */
  private async connectToSocketWithRetry(): Promise<void> {
    let socketDetected = false;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= SOCKET_CONNECT_MAX_ATTEMPTS; attempt++) {
      const delay = SOCKET_CONNECT_INITIAL_DELAY_MS * 2 ** (attempt - 1);

      if (!fs.existsSync(this.config.socketPath)) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      if (!socketDetected) {
        socketDetected = true;
        logger.debug("Socket file found", { socketPath: this.config.socketPath });
      }

      try {
        await this.client.connect(this.config.socketPath);
        return;
      } catch (error) {
        lastError = error;
        if (!this.isRetryableSocketConnectError(error)) {
          throw error;
        }

        logger.warn("Deno socket connect failed, retrying", {
          attempt,
          maxAttempts: SOCKET_CONNECT_MAX_ATTEMPTS,
          nextDelayMs: delay,
        });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    const timeoutMs = SOCKET_CONNECT_INITIAL_DELAY_MS * (2 ** SOCKET_CONNECT_MAX_ATTEMPTS - 1);
    const lastErrorMessage = lastError instanceof Error ? lastError.message : "socket unavailable";
    throw new Error(
      `Failed to connect to Deno sidecar after ${timeoutMs}ms: ${this.config.socketPath} (${lastErrorMessage})`,
    );
  }

  private isRetryableSocketConnectError(error: unknown): boolean {
    if (error instanceof Error) {
      const errnoError = error as NodeJS.ErrnoException;
      if (errnoError.code === "ECONNREFUSED" || errnoError.code === "ENOENT") {
        return true;
      }

      return error.message.includes("ECONNREFUSED") || error.message.includes("ENOENT");
    }

    return false;
  }

  /**
   * Wait for ready signal from Deno.
   */
  private async waitForReady(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Deno ready timeout after ${this.config.readyTimeoutMs}ms`));
      }, this.config.readyTimeoutMs);

      this.client.setNotificationHandler((method, params) => {
        if (method === "ready") {
          clearTimeout(timeout);
          this.ready = true;
          logger.debug("Deno ready", { params });

          // Restore normal notification handler
          this.client.setNotificationHandler((m, p) => this.handleNotification(m, p));
          resolve();
        } else {
          this.handleNotification(method, params);
        }
      });
    });
  }

  /**
   * Create a timeout promise for action execution.
   */
  private createTimeout(action: string): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Action timeout: ${action} after ${this.config.actionTimeoutMs}ms`));
      }, this.config.actionTimeoutMs);
    });
  }

  /**
   * Handle notifications from Deno.
   */
  private handleNotification(method: string, params: unknown): void {
    logger.debug("Notification from Deno", { method, params });
  }

  /**
   * Handle service calls from Deno (CommandExecutor).
   * Dispatches via the service registry for backwards-compatible method resolution.
   */
  private async handleServiceCall(method: string, params: unknown): Promise<unknown> {
    if (method !== "serviceCall") {
      throw new Error(`Unknown method: ${method}`);
    }

    const {
      service,
      method: serviceMethod,
      args,
      parentRequestId,
      context: ipcContext,
    } = params as ServiceCallParams;

    const pendingRequest = this.pendingRequests.get(parentRequestId);
    if (!pendingRequest) {
      throw new Error(
        `Received service call but no request found for executionId: ${parentRequestId}`,
      );
    }

    const { actualServices, onProgress } = pendingRequest;
    const context: ServiceCallContext = {
      onProgress,
      playerId: ipcContext?.playerId != null ? String(ipcContext.playerId) : undefined,
    };

    try {
      switch (service) {
        case "content":
          return dispatchMethod(
            contentMethods,
            "content",
            serviceMethod,
            args,
            actualServices.content,
            context,
          );
        case "playerContent":
          return dispatchMethod(
            playerContentMethods,
            "playerContent",
            serviceMethod,
            args,
            actualServices.playerContent,
            context,
          );
        case "llm":
          return dispatchMethod(
            llmMethods,
            "llm",
            serviceMethod,
            args,
            actualServices.llm,
            context,
          );
        case "events":
          return dispatchMethod(
            eventsMethods,
            "events",
            serviceMethod,
            args,
            actualServices.events,
            context,
          );
        case "words":
          return dispatchMethod(
            wordsMethods,
            "words",
            serviceMethod,
            args,
            actualServices.words,
            context,
          );
        case "random":
          return dispatchMethod(
            randomMethods,
            "random",
            serviceMethod,
            args,
            actualServices.random,
            context,
          );
        case "topics":
          return dispatchMethod(
            topicsMethods,
            "topics",
            serviceMethod,
            args,
            actualServices.topics,
            context,
          );
        case "date":
          return dispatchMethod(
            dateMethods,
            "date",
            serviceMethod,
            args,
            actualServices.date,
            context,
          );
        case "effects":
          return dispatchMethod(
            effectsMethods,
            "effects",
            serviceMethod,
            args,
            actualServices.effects,
            context,
          );
        case "embeddings":
          return dispatchMethod(
            embeddingsMethods,
            "embeddings",
            serviceMethod,
            args,
            actualServices.embeddings,
            context,
          );
        case "images":
          return dispatchMethod(
            imagesMethods,
            "images",
            serviceMethod,
            args,
            actualServices.images,
            context,
          );
        case "voting":
          return dispatchMethod(
            votingMethods,
            "voting",
            serviceMethod,
            args,
            actualServices.voting,
            context,
          );
        default:
          throw new Error(`Unknown service: ${service}`);
      }
    } catch (error) {
      // Re-throw with error type info preserved
      if (isLoomServiceError(error)) {
        throw error;
      }
      throw error;
    }
  }
}
