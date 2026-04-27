/**
 * GameWorker wraps a Deno Web Worker for game execution.
 * Each worker has its own V8 isolate providing true isolation.
 */

import type { ExecuteParams, ExecuteResult } from "../protocol.ts";
import type {
  MainToWorkerMessage,
  WorkerState,
  WorkerStats,
  WorkerToMainMessage,
} from "./types.ts";

interface PendingOperation {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
}

export type ServiceCallHandler = (
  parentRequestId: string,
  service: string,
  method: string,
  args: unknown[],
  context?: Record<string, unknown>,
) => Promise<unknown>;

export class GameWorker {
  readonly id: string;
  private worker: Worker;
  private _state: WorkerState = "idle";
  private _currentBundlePath: string | null = null;
  private _lastUsed: number = Date.now();
  private _executionCount: number = 0;

  private pendingOperations = new Map<string, PendingOperation>();
  private operationIdCounter = 0;
  private readyPromise: Promise<void>;
  private readyResolve!: () => void;
  private serviceCallHandler: ServiceCallHandler;

  constructor(id: string, serviceCallHandler: ServiceCallHandler) {
    this.id = id;
    this.serviceCallHandler = serviceCallHandler;

    this.readyPromise = new Promise((resolve) => {
      this.readyResolve = resolve;
    });

    // Create Web Worker with the entry point
    // Using import.meta.resolve to get the URL relative to this module
    const workerUrl = new URL("./worker-entry.ts", import.meta.url);
    this.worker = new Worker(workerUrl.href, {
      type: "module",
      name: `game-worker-${id}`,
    });

    this.worker.onmessage = this.handleMessage.bind(this);
    this.worker.onerror = this.handleError.bind(this);
  }

  get state(): WorkerState {
    return this._state;
  }

  get currentBundlePath(): string | null {
    return this._currentBundlePath;
  }

  get lastUsed(): number {
    return this._lastUsed;
  }

  getStats(): WorkerStats {
    return {
      id: this.id,
      state: this._state,
      currentBundlePath: this._currentBundlePath,
      lastUsed: this._lastUsed,
      executionCount: this._executionCount,
    };
  }

  /**
   * Atomically try to claim this worker.
   * Returns true if successful (worker was idle), false otherwise.
   */
  tryClaim(): boolean {
    if (this._state !== "idle") {
      return false;
    }
    this._state = "busy";
    this._lastUsed = Date.now();
    return true;
  }

  /**
   * Release the worker back to idle state.
   */
  release(): void {
    if (this._state === "busy") {
      this._state = "idle";
      this._lastUsed = Date.now();
    }
  }

  /**
   * Wait for the worker to be ready.
   */
  async waitForReady(): Promise<void> {
    return this.readyPromise;
  }

  /**
   * Load a game bundle into this worker.
   * Assumes the worker is already claimed (busy).
   */
  async loadBundle(bundlePath: string): Promise<{ gameName: string }> {
    if (this._state === "unhealthy") {
      throw new Error(`Worker ${this.id} is unhealthy`);
    }

    const id = this.nextOperationId();

    return new Promise((resolve, reject) => {
      this.pendingOperations.set(id, {
        resolve: (result) => {
          const r = result as { success: boolean; gameName?: string; error?: string };
          if (r.success && r.gameName) {
            this._currentBundlePath = bundlePath;
            resolve({ gameName: r.gameName });
          } else {
            reject(new Error(r.error || "Failed to load bundle"));
          }
        },
        reject,
      });

      const message: MainToWorkerMessage = {
        type: "loadBundle",
        id,
        bundlePath,
      };
      this.worker.postMessage(message);
    });
  }

  /**
   * Execute a game action in this worker.
   * Assumes the worker is already claimed (busy).
   */
  async execute(params: ExecuteParams): Promise<ExecuteResult> {
    if (this._state === "unhealthy") {
      throw new Error(`Worker ${this.id} is unhealthy`);
    }

    if (this._state !== "busy") {
      throw new Error(`Worker ${this.id} must be claimed before execute`);
    }

    this._executionCount++;

    const id = this.nextOperationId();

    return new Promise<ExecuteResult>((resolve, reject) => {
      this.pendingOperations.set(id, {
        resolve: (result) => resolve(result as ExecuteResult),
        reject,
      });

      const message: MainToWorkerMessage = {
        type: "execute",
        id,
        params,
      };
      this.worker.postMessage(message);
    });
  }

  /**
   * Terminate this worker.
   */
  terminate(): void {
    const message: MainToWorkerMessage = { type: "terminate" };
    this.worker.postMessage(message);

    // Also forcefully terminate after a short delay
    setTimeout(() => {
      this.worker.terminate();
    }, 100);

    // Reject all pending operations
    for (const [_id, pending] of this.pendingOperations) {
      pending.reject(new Error("Worker terminated"));
    }
    this.pendingOperations.clear();
    this._state = "unhealthy";
  }

  /**
   * Mark worker as unhealthy.
   */
  markUnhealthy(): void {
    this._state = "unhealthy";
  }

  private nextOperationId(): string {
    return `op-${++this.operationIdCounter}-${Date.now()}`;
  }

  private handleMessage(event: MessageEvent<WorkerToMainMessage>): void {
    const message = event.data;

    switch (message.type) {
      case "ready":
        this.readyResolve();
        break;

      case "loadBundleResult":
        this.resolveOperation(message.id, message);
        break;

      case "executeResult":
        this.resolveOperation(message.id, message.result);
        break;

      case "serviceCall":
        this.handleServiceCall(message);
        break;

      case "error":
        if (message.id) {
          this.rejectOperation(message.id, new Error(message.message));
        } else {
          console.error(`[Worker ${this.id}] Error:`, message.message);
          this._state = "unhealthy";
        }
        break;

      default:
        console.warn(
          `[Worker ${this.id}] Unknown message type:`,
          (message as { type: string }).type,
        );
    }
  }

  private async handleServiceCall(
    message: WorkerToMainMessage & { type: "serviceCall" },
  ): Promise<void> {
    try {
      const result = await this.serviceCallHandler(
        message.parentRequestId,
        message.service,
        message.method,
        message.args,
        message.context,
      );

      const response: MainToWorkerMessage = {
        type: "serviceResponse",
        id: message.id,
        callId: message.callId,
        result,
      };
      this.worker.postMessage(response);
    } catch (error) {
      const errData: { message: string; data?: unknown } = {
        message: error instanceof Error ? error.message : String(error),
      };
      const ext = error as { errorType?: string; details?: Record<string, unknown> };
      if (ext.errorType) {
        errData.data = { errorType: ext.errorType, details: ext.details };
      }
      const response: MainToWorkerMessage = {
        type: "serviceResponse",
        id: message.id,
        callId: message.callId,
        error: errData,
      };
      this.worker.postMessage(response);
    }
  }

  private handleError(event: ErrorEvent): void {
    console.error(`[Worker ${this.id}] Unhandled error:`, event.message);
    this._state = "unhealthy";

    // Reject all pending operations
    for (const [_id, pending] of this.pendingOperations) {
      pending.reject(new Error(`Worker error: ${event.message}`));
    }
    this.pendingOperations.clear();
  }

  private resolveOperation(id: string, result: unknown): void {
    const pending = this.pendingOperations.get(id);
    if (pending) {
      this.pendingOperations.delete(id);
      pending.resolve(result);
    }
  }

  private rejectOperation(id: string, error: Error): void {
    const pending = this.pendingOperations.get(id);
    if (pending) {
      this.pendingOperations.delete(id);
      pending.reject(error);
    }
  }
}
