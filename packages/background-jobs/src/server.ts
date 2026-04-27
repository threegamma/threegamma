import type { Server } from "node:http";
import { logger } from "@fifth-door/logger";
import { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import { serve as nodeServe } from "@hono/node-server";
import * as Sentry from "@sentry/node";
import { asValue } from "awilix";
import { initLogger } from "braintrust";
import { Hono } from "hono";
import { serve } from "inngest/hono";
import { container, database } from "./container";
import {
  cleanupCancelledTurn,
  dailyGameGenReport,
  executeBotTurn,
  executeLoomInferenceTurn,
  generateGameAssets,
  inngest,
  serviceHeartbeat,
} from "./functions/index";

// Initialize Braintrust for tracing
initLogger({
  projectId: "e96a7f4a-7a81-4f81-9211-461c0cbf899e",
  apiKey: process.env.BRAINTRUST_API_KEY,
});

const app = new Hono();

// Mount Inngest webhook - Inngest calls this to run your functions
app.all(
  "/api/inngest",
  serve({
    client: inngest,
    functions: [
      dailyGameGenReport,
      cleanupCancelledTurn,
      executeBotTurn,
      executeLoomInferenceTurn,
      generateGameAssets,
      serviceHeartbeat,
    ],
  }),
);

// Health check endpoint
app.get("/health", (c) => c.json({ status: "ok", service: "jobs" }));

const port = Number(process.env.PORT || 4445);

/**
 * Start the jobs server.
 */
async function startServer() {
  // Initialize Deno pool for Loom inference turns and health checks.
  // The Deno worker runs as a sibling process managed by s6-overlay, communicating via Unix socket.
  const socketPath =
    process.env.LOOM_SOCKET_PATH || `/tmp/loom-deno-worker-${process.env.PORT || "4445"}.sock`;
  const denoPool = new DenoPoolManager({ socketPath });
  container.register({ denoPool: asValue(denoPool) });

  try {
    await denoPool.start();

    denoPool.setFatalErrorCallback((error: Error) => {
      logger.error("Deno sidecar unreachable - crashing to trigger restart", {
        error: error.message,
      });
      Sentry.captureException(error, {
        tags: { component: "DenoPool", operation: "healthCheck" },
      });
      process.exit(1);
    });

    denoPool.startHealthMonitor();
    logger.debug("Deno pool connected for game testing", { socketPath });
  } catch (error) {
    logger.warn("Deno sidecar not available - game testing will be disabled", {
      socketPath,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const server = nodeServe({
    fetch: app.fetch,
    port,
    hostname: "0.0.0.0",
  }) as Server;

  // Render's load balancer keeps connections alive longer than Node's default 5s.
  // Without this, the server closes idle connections that Render still expects to use → 502.
  if ("keepAliveTimeout" in server) {
    server.keepAliveTimeout = 120_000;
  }
  if ("headersTimeout" in server) {
    server.headersTimeout = 120_000;
  }

  logger.info(`Background jobs (through Inngest) running on http://localhost:${port}`);

  return { server, denoPool };
}

startServer()
  .then(({ server, denoPool }) => {
    let shuttingDown = false;

    async function gracefulShutdown(signal: string) {
      if (shuttingDown) return;
      shuttingDown = true;

      logger.info(`Received ${signal}, starting graceful shutdown...`);

      const shutdownTimeout = setTimeout(() => {
        logger.warn("Graceful shutdown timed out after 270s, forcing exit");
        process.exit(1);
      }, 270_000);

      try {
        // Stop accepting new connections and wait for active ones to drain.
        // server.close() callback fires only after all in-flight HTTP handlers
        // (including Inngest agent turns) have finished their responses.
        await new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeIdleConnections();
        });
        logger.debug("All connections drained");

        denoPool.stopHealthMonitor();
        await denoPool.shutdown();
        logger.debug("Deno pool shut down");

        const redis = container.resolve("redis");
        const sharedRedisSubscriber = container.resolve("sharedRedisSubscriber");
        const agentSessionStreamReader = container.resolve("agentSessionStreamReader");
        await agentSessionStreamReader.shutdown();
        await Promise.all([redis.quit(), sharedRedisSubscriber.cleanup()]);
        logger.debug("Redis connections closed");

        await database.destroy();
        logger.debug("Database connection pool closed");

        await Sentry.close(2000);

        logger.debug("Graceful shutdown complete");
      } catch (error) {
        logger.error("Error during graceful shutdown:", error);
      }

      clearTimeout(shutdownTimeout);
      process.exit(0);
    }

    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  })
  .catch((error) => {
    logger.error("Failed to start server", { error });
    Sentry.captureException(error, {
      tags: { component: "JobsServer", operation: "startup" },
    });
    process.exit(1);
  });
