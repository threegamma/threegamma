/**
 * Shared types for the Deno Worker Pool.
 */

import type { ExecuteParams, ExecuteResult } from "../protocol.ts";

// ============================================================================
// Pool Configuration
// ============================================================================

export interface PoolConfig {
  /** Minimum number of workers to keep alive */
  minWorkers: number;
  /** Maximum number of workers */
  maxWorkers: number;
  /** Target number of workers to pre-warm per bundle */
  prewarmWorkers: number;
  /** Time in ms before idle workers are terminated */
  idleTimeoutMs: number;
  /** Memory budget per worker in MB (for scaling calculations) */
  memoryLimitMb: number;
  /** Fraction of free memory to use (0-1) */
  memoryFraction: number;
}

export const DEFAULT_POOL_CONFIG: PoolConfig = {
  minWorkers: parseInt(Deno.env.get("DENO_POOL_MIN_WORKERS") || "2", 10),
  maxWorkers: parseInt(Deno.env.get("DENO_POOL_MAX_WORKERS") || "1000", 10),
  prewarmWorkers: parseInt(Deno.env.get("DENO_POOL_PREWARM_WORKERS") || "2", 10),
  idleTimeoutMs: 600000, // 10 minutes
  memoryLimitMb: parseInt(Deno.env.get("DENO_POOL_MEMORY_LIMIT_MB") || "48", 10),
  memoryFraction: 0.5,
};

// ============================================================================
// Worker State
// ============================================================================

export type WorkerState = "idle" | "busy" | "unhealthy";

export interface WorkerStats {
  id: string;
  state: WorkerState;
  currentBundlePath: string | null;
  lastUsed: number;
  executionCount: number;
  memoryUsage?: {
    heapUsed: number;
    heapTotal: number;
    external: number;
  };
}

// ============================================================================
// Pool Statistics
// ============================================================================

export interface PoolStats {
  totalWorkers: number;
  idleWorkers: number;
  busyWorkers: number;
  queuedRequests: number;
  workers: WorkerStats[];
}

// ============================================================================
// Messages between Main Thread and Worker
// ============================================================================

export type MainToWorkerMessage =
  | {
      type: "loadBundle";
      id: string;
      bundlePath: string;
    }
  | {
      type: "execute";
      id: string;
      params: ExecuteParams;
    }
  | {
      type: "serviceResponse";
      id: string;
      callId: string;
      result?: unknown;
      error?: { message: string; code?: number; data?: unknown };
    }
  | {
      type: "terminate";
    };

export type WorkerToMainMessage =
  | {
      type: "loadBundleResult";
      id: string;
      success: boolean;
      gameName?: string;
      error?: string;
    }
  | {
      type: "executeResult";
      id: string;
      result: ExecuteResult;
    }
  | {
      type: "serviceCall";
      id: string;
      callId: string;
      parentRequestId: string;
      service: string;
      method: string;
      args: unknown[];
      context?: Record<string, unknown>;
    }
  | {
      type: "ready";
    }
  | {
      type: "error";
      id?: string;
      message: string;
      stack?: string;
    };

// ============================================================================
// Internal Request Types
// ============================================================================

export interface PendingRequest {
  resolve: (result: ExecuteResult) => void;
  reject: (error: Error) => void;
  params: ExecuteParams;
  bundlePath: string;
  startTime: number;
}

export interface PendingServiceCall {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}
