/**
 * Deno worker entry point.
 * Starts the Unix socket server and manages a pool of Web Workers for game execution.
 */

import "./logger-setup.ts";
import { logger } from "@fifth-door/logger";
import type { ExecuteParams, ReadyParams, WarmBundleParams } from "./protocol.ts";
import { SocketServer } from "./socket-server.ts";
import { WorkerPool } from "./worker-pool/index.ts";

const port = Deno.env.get("PORT") || "4444";
const SOCKET_PATH = Deno.env.get("LOOM_SOCKET_PATH") || `/tmp/loom-deno-worker-${port}.sock`;
const VERSION = "2.0.0";

const socket = new SocketServer();

/**
 * Map of execution IDs to their pending request context.
 * Used to route service calls from workers back to the correct Node.js context.
 */
const pendingExecutions = new Map<
  string,
  {
    bundlePath: string;
  }
>();

/**
 * Service call handler - routes service calls from workers to Node.js via socket.
 */
async function handleServiceCall(
  parentRequestId: string,
  service: string,
  method: string,
  args: unknown[],
  context?: Record<string, unknown>,
): Promise<unknown> {
  return socket.sendRequest("serviceCall", {
    callId: `pool-${service}-${method}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    parentRequestId,
    sdkVersion: "2.0.0",
    service,
    method,
    args,
    context,
  });
}

const pool = new WorkerPool(handleServiceCall);

// Send ready notification when Node.js connects
socket.setConnectHandler(async () => {
  // Start the pool when Node.js connects
  await pool.start();

  const readyParams: ReadyParams = { version: VERSION };
  socket.sendNotification("ready", readyParams);
});

/**
 * Handle incoming requests from Node.js.
 */
async function handleRequest(
  method: string,
  params: unknown,
  _requestId: string,
): Promise<unknown> {
  switch (method) {
    case "loadBundle": {
      // With the pool, bundles are loaded lazily when needed
      // This is kept for API compatibility but is now a no-op hint
      return { gameName: "pending" };
    }

    case "warmBundle": {
      // Pre-warm workers with a bundle to eliminate cold start latency
      const { bundlePath } = params as WarmBundleParams;
      await pool.warmBundle(bundlePath);
      const stats = pool.getStats();
      const warmedWorkers = stats.workers.filter((w) => w.currentBundlePath === bundlePath).length;
      return { workersWarmed: warmedWorkers };
    }

    case "execute": {
      const executeParams = params as ExecuteParams & { bundlePath?: string };

      // Get bundle path from params or from pending execution context
      const bundlePath = executeParams.bundlePath;
      if (!bundlePath) {
        throw new Error("execute requires bundlePath");
      }

      // Track execution for service call routing
      pendingExecutions.set(executeParams.executionId, { bundlePath });

      try {
        const result = await pool.execute(bundlePath, executeParams);
        return result;
      } finally {
        pendingExecutions.delete(executeParams.executionId);
      }
    }

    case "ping": {
      return { pong: true, timestamp: Date.now() };
    }

    case "poolStats": {
      return pool.getStats();
    }

    case "shutdown": {
      await pool.shutdown();
      setTimeout(() => {
        socket.close();
        Deno.exit(0);
      }, 100);
      return { shutdown: true };
    }

    default:
      throw new Error(`Unknown method: ${method}`);
  }
}

socket.setRequestHandler(handleRequest);

// Handle signals for graceful shutdown (s6-overlay sends SIGTERM)
Deno.addSignalListener("SIGINT", async () => {
  logger.info("SIGINT received, shutting down...");
  await pool.shutdown();
  Deno.exit(0);
});

Deno.addSignalListener("SIGTERM", async () => {
  logger.info("SIGTERM received, shutting down...");
  await pool.shutdown();
  Deno.exit(0);
});

// Start listening
try {
  await socket.listen(SOCKET_PATH);
} catch (error) {
  logger.error("Fatal error:", error);
  Deno.exit(1);
}
