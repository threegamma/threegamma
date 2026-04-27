/**
 * WorkerPool manages a pool of GameWorkers inside Deno.
 * Provides game affinity, queue management, and dynamic scaling.
 */

import type { ExecuteParams, ExecuteResult } from "../protocol.ts";
import { GameWorker, type ServiceCallHandler } from "./game-worker.ts";
import type { PendingRequest, PoolConfig, PoolStats } from "./types.ts";
import { DEFAULT_POOL_CONFIG } from "./types.ts";

export class WorkerPool {
  private config: PoolConfig;
  private workers = new Map<string, GameWorker>();
  private pendingRequests: PendingRequest[] = [];
  private workerIdCounter = 0;
  private serviceCallHandler: ServiceCallHandler;
  private idleCheckInterval: number | null = null;
  private scalingInterval: number | null = null;
  private shutdownFlag = false;

  constructor(serviceCallHandler: ServiceCallHandler, config: Partial<PoolConfig> = {}) {
    this.config = { ...DEFAULT_POOL_CONFIG, ...config };
    this.serviceCallHandler = serviceCallHandler;
  }

  /**
   * Start the worker pool.
   */
  async start(): Promise<void> {
    // Create minimum number of workers
    const createPromises: Promise<GameWorker>[] = [];
    for (let i = 0; i < this.config.minWorkers; i++) {
      createPromises.push(this.createWorker());
    }
    await Promise.all(createPromises);

    // Start idle worker cleanup
    this.idleCheckInterval = setInterval(() => {
      this.cleanupIdleWorkers();
    }, 10000);

    // Start scaling check
    this.scalingInterval = setInterval(() => {
      this.adjustPoolSize();
    }, 5000);
  }

  /**
   * Execute a game action, routing to appropriate worker.
   * All requests go through the queue to ensure proper serialization.
   */
  async execute(bundlePath: string, params: ExecuteParams): Promise<ExecuteResult> {
    if (this.shutdownFlag) {
      throw new Error("Pool is shutting down");
    }

    // Queue the request and process
    return this.queueRequest(bundlePath, params);
  }

  /**
   * Shutdown the pool gracefully.
   */
  async shutdown(): Promise<void> {
    this.shutdownFlag = true;

    // Clear intervals
    if (this.idleCheckInterval !== null) {
      clearInterval(this.idleCheckInterval);
    }
    if (this.scalingInterval !== null) {
      clearInterval(this.scalingInterval);
    }

    // Reject all pending requests
    for (const pending of this.pendingRequests) {
      pending.reject(new Error("Pool shutting down"));
    }
    this.pendingRequests = [];

    // Terminate all workers
    for (const worker of this.workers.values()) {
      worker.terminate();
    }
    this.workers.clear();
  }

  /**
   * Get pool statistics.
   */
  getStats(): PoolStats {
    const workerStats = Array.from(this.workers.values()).map((w) => w.getStats());

    return {
      totalWorkers: this.workers.size,
      idleWorkers: workerStats.filter((w) => w.state === "idle").length,
      busyWorkers: workerStats.filter((w) => w.state === "busy").length,
      queuedRequests: this.pendingRequests.length,
      workers: workerStats,
    };
  }

  /**
   * Pre-warm workers with a bundle to eliminate cold start latency.
   * Prioritizes workers without any bundle loaded, to avoid displacing other games.
   * Warms at most 2 workers to leave capacity for other games.
   */
  async warmBundle(bundlePath: string): Promise<void> {
    console.log(`[WorkerPool] Warming bundle: ${bundlePath}`);

    // Ensure minimum workers exist
    while (this.workers.size < this.config.minWorkers) {
      await this.createWorker();
    }

    // Count how many workers already have this bundle
    let workersWithBundle = 0;
    for (const worker of this.workers.values()) {
      if (worker.currentBundlePath === bundlePath) {
        workersWithBundle++;
      }
    }

    // Target: at least prewarmWorkers workers with this bundle
    const workersToWarm = Math.max(0, this.config.prewarmWorkers - workersWithBundle);

    if (workersToWarm === 0) {
      console.log(`[WorkerPool] Bundle already warm on ${workersWithBundle} workers`);
      return;
    }

    // Prioritize workers without any bundle (fresh workers)
    const loadPromises: Promise<void>[] = [];
    const candidates = Array.from(this.workers.values())
      .filter((w) => w.state === "idle" && w.currentBundlePath !== bundlePath)
      .sort((a, b) => {
        // Prefer workers with no bundle loaded
        if (a.currentBundlePath === null && b.currentBundlePath !== null) return -1;
        if (a.currentBundlePath !== null && b.currentBundlePath === null) return 1;
        return 0;
      });

    for (const worker of candidates) {
      if (loadPromises.length >= workersToWarm) break;
      if (!worker.tryClaim()) continue;

      loadPromises.push(
        worker
          .loadBundle(bundlePath)
          .then(() => {
            console.log(`[WorkerPool] Warmed bundle on ${worker.id}`);
          })
          .catch((err) => {
            console.error(`[WorkerPool] Failed to warm bundle on ${worker.id}:`, err);
          })
          .finally(() => {
            worker.release();
          }),
      );
    }

    await Promise.all(loadPromises);
    console.log(`[WorkerPool] Bundle warming complete, ${loadPromises.length} workers warmed`);
  }

  private async createWorker(): Promise<GameWorker> {
    const id = `worker-${++this.workerIdCounter}`;
    const worker = new GameWorker(id, this.serviceCallHandler);

    this.workers.set(id, worker);
    await worker.waitForReady();

    return worker;
  }

  private async createWorkerSync(): Promise<GameWorker | null> {
    try {
      return await this.createWorker();
    } catch (error) {
      console.error("[WorkerPool] Failed to create worker:", error);
      return null;
    }
  }

  /**
   * Try to claim an idle worker, preferring one with the bundle already loaded.
   * Returns the claimed worker or null if none available.
   */
  private tryClaimWorker(bundlePath: string): GameWorker | null {
    // First try to find one with the bundle already loaded
    for (const worker of this.workers.values()) {
      if (worker.currentBundlePath === bundlePath && worker.tryClaim()) {
        return worker;
      }
    }

    // Otherwise claim any idle worker
    for (const worker of this.workers.values()) {
      if (worker.tryClaim()) {
        return worker;
      }
    }

    return null;
  }

  private async executeOnWorker(
    worker: GameWorker,
    bundlePath: string,
    params: ExecuteParams,
    queueStartTime: number,
  ): Promise<ExecuteResult> {
    const queueWaitMs = Date.now() - queueStartTime;
    let bundleLoadMs = 0;

    try {
      // Load bundle if needed
      if (worker.currentBundlePath !== bundlePath) {
        console.log(`[WorkerPool] Loading bundle on ${worker.id}: ${bundlePath}`);
        const bundleStartTime = Date.now();
        await worker.loadBundle(bundlePath);
        bundleLoadMs = Date.now() - bundleStartTime;

        // Proactively load bundle on other idle workers in background
        this.warmOtherWorkers(bundlePath, worker.id);
      }

      // Execute the action
      const result = await worker.execute(params);

      // Add pool-level timing stats
      result.stats.queueWaitMs = queueWaitMs;
      result.stats.bundleLoadMs = bundleLoadMs;

      return result;
    } catch (error) {
      // Mark worker unhealthy on errors
      console.error(`[WorkerPool] Error on worker ${worker.id}:`, error);
      worker.markUnhealthy();

      // Try to recover by creating a new worker
      this.removeWorker(worker.id);
      if (this.workers.size < this.config.minWorkers) {
        this.createWorker().catch((e) =>
          console.error("[WorkerPool] Failed to create replacement worker:", e),
        );
      }

      throw error;
    } finally {
      // Always release the worker when done
      worker.release();
    }
  }

  /**
   * Load bundle on ONE other idle worker in the background.
   * This ensures a backup worker is ready for concurrent requests,
   * while leaving other workers available for different games.
   */
  private warmOtherWorkers(bundlePath: string, excludeWorkerId: string): void {
    for (const worker of this.workers.values()) {
      if (worker.id === excludeWorkerId) continue;
      if (worker.currentBundlePath === bundlePath) continue;
      if (!worker.tryClaim()) continue;

      // Load bundle in background, release when done
      worker
        .loadBundle(bundlePath)
        .then(() => {
          console.log(`[WorkerPool] Background-warmed bundle on ${worker.id}`);
        })
        .catch((err) => {
          console.error(`[WorkerPool] Failed to warm bundle on ${worker.id}:`, err);
        })
        .finally(() => {
          worker.release();
        });

      // Only warm ONE additional worker
      return;
    }
  }

  private queueRequest(bundlePath: string, params: ExecuteParams): Promise<ExecuteResult> {
    return new Promise((resolve, reject) => {
      const request: PendingRequest = {
        resolve,
        reject,
        params,
        bundlePath,
        startTime: Date.now(),
      };
      this.pendingRequests.push(request);

      // Trigger queue processing
      this.processQueue();
    });
  }

  private isProcessingQueue = false;

  private async processQueue(): Promise<void> {
    // Prevent concurrent queue processing
    if (this.isProcessingQueue) {
      return;
    }
    this.isProcessingQueue = true;

    try {
      while (this.pendingRequests.length > 0) {
        // Atomically claim a worker (prefer one with matching bundle)
        const request = this.pendingRequests[0];
        let worker = this.tryClaimWorker(request.bundlePath);

        // If no worker available, try to create one
        if (!worker && this.workers.size < this.config.maxWorkers) {
          const newWorker = await this.createWorkerSync();
          if (newWorker?.tryClaim()) {
            worker = newWorker;
          }
        }

        // If still no worker, wait for one to become available
        if (!worker) {
          break;
        }

        // Remove request from queue and process
        this.pendingRequests.shift();

        // Execute on the worker (don't await - let it run in parallel)
        this.executeOnWorker(worker, request.bundlePath, request.params, request.startTime)
          .then(request.resolve)
          .catch(request.reject)
          .finally(() => {
            // When worker becomes idle, try to process more requests
            this.processQueue();
          });
      }
    } finally {
      this.isProcessingQueue = false;
    }
  }

  private cleanupIdleWorkers(): void {
    if (this.shutdownFlag) return;

    const now = Date.now();
    const workersToRemove: string[] = [];

    for (const worker of this.workers.values()) {
      // Keep minimum workers
      if (this.workers.size - workersToRemove.length <= this.config.minWorkers) {
        break;
      }

      // Check for unhealthy workers
      if (worker.state === "unhealthy") {
        workersToRemove.push(worker.id);
        continue;
      }

      // Check for idle timeout
      if (worker.state === "idle" && now - worker.lastUsed > this.config.idleTimeoutMs) {
        workersToRemove.push(worker.id);
      }
    }

    for (const id of workersToRemove) {
      this.removeWorker(id);
    }

    if (workersToRemove.length > 0) {
      console.log(
        `[WorkerPool] Cleaned up ${workersToRemove.length} workers, total: ${this.workers.size}`,
      );
    }
  }

  private adjustPoolSize(): void {
    if (this.shutdownFlag) return;

    // Scale up if queue is building and all workers are busy
    if (this.pendingRequests.length > 0 && this.workers.size < this.config.maxWorkers) {
      const idleCount = Array.from(this.workers.values()).filter((w) => w.state === "idle").length;

      if (idleCount === 0) {
        // All workers busy and queue has items, scale up
        const targetWorkers = this.calculateTargetWorkers();
        const workersToCreate = Math.min(
          targetWorkers - this.workers.size,
          this.pendingRequests.length,
          2, // Create at most 2 at a time
        );

        for (let i = 0; i < workersToCreate; i++) {
          this.createWorker()
            .then(() => {
              // New worker created, trigger queue processing
              this.processQueue();
            })
            .catch((e) => console.error("[WorkerPool] Failed to scale up:", e));
        }
      }
    }
  }

  private calculateTargetWorkers(): number {
    try {
      const memInfo = Deno.systemMemoryInfo();
      const freeMemory = memInfo.free;
      const usableMemory = freeMemory * this.config.memoryFraction;
      const memoryPerWorker = this.config.memoryLimitMb * 1024 * 1024;
      const calculated = Math.floor(usableMemory / memoryPerWorker);
      return Math.max(this.config.minWorkers, Math.min(calculated, this.config.maxWorkers));
    } catch {
      // Fallback if memory info unavailable
      return this.config.maxWorkers;
    }
  }

  private removeWorker(id: string): void {
    const worker = this.workers.get(id);
    if (worker) {
      worker.terminate();
      this.workers.delete(id);
      console.log(`[WorkerPool] Removed worker ${id}, total: ${this.workers.size}`);
    }
  }
}
