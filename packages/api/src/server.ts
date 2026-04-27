import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { logger, runWithLogContext } from "@fifth-door/logger";
import { serve } from "@hono/node-server";
import { RPCHandler } from "@orpc/server/fetch";
import * as Sentry from "@sentry/node";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { container, database } from "./container";
import { captureErrorToSentry } from "./lib/sentry";
import { router } from "./routers/index";
import { externalRoutes, internalRoutes, loomRoutes } from "./routes";
import type { RequestContext } from "./types/hono";

const app = new Hono<{ Variables: RequestContext }>();

function normalizeOptionalNumber(value: unknown): number | undefined {
  return value == null ? undefined : Number(value);
}

function normalizeSessionUser(user: RequestContext["user"]): RequestContext["user"] {
  if (!user) return user;

  const userRecord = user as Record<string, unknown>;
  return {
    ...user,
    sessionTokenLimit: normalizeOptionalNumber(userRecord.sessionTokenLimit),
    userTokenLimit: normalizeOptionalNumber(userRecord.userTokenLimit),
  };
}

// Sentry request handler middleware - must be first
app.use("/*", async (c, next) => {
  const path = c.req.path;

  // Set tags on isolation scope (will appear in transaction)
  Sentry.setTag("request.method", c.req.method);
  Sentry.setTag("request.path", path);
  // Detect SSE endpoints (long-lived connections that stream events)
  Sentry.setTag("request.type", path.endsWith("Updates") ? "sse" : "http");

  const requestId = randomUUID();
  const clientIp =
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
    c.req.header("x-real-ip") ||
    "unknown";
  Sentry.setContext("request", {
    method: c.req.method,
    url: c.req.url,
    headers: Object.fromEntries(c.req.raw.headers.entries()),
    id: requestId,
  });
  c.set("requestId", requestId);
  c.set("clientIp", clientIp);

  return next();
});

// Request ID and logging middleware - must be after Sentry
app.use("/*", async (c, next) => {
  const method = c.req.method;
  const path = c.req.path;
  const requestId = c.get("requestId");

  // Run all subsequent handlers within this request ID context for logging
  await runWithLogContext(requestId, async () => {
    const startTime = Date.now();
    logger.info(`${method} ${path}`);

    await next();

    const elapsed = Date.now() - startTime;
    const status = c.res.status;
    const statusText = status < 400 ? "OK" : "ERROR";
    logger.info(`${statusText} ${status} - ${method} ${path} [${elapsed}ms]`);
  });

  // Add request ID to response headers for client-side tracking
  c.header("X-Request-ID", requestId);
});

// CORS setup for frontend communication
app.use(
  "/*",
  cors({
    origin: process.env.CORS_ORIGINS?.split(",") || ["http://localhost:5173"],
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["X-Request-ID"], // Allow frontend to access request ID
    credentials: true, // Required for Better Auth cookies
  }),
);

// Global error handler - catches all unhandled errors
app.onError((err, c) => {
  captureErrorToSentry(err, { honoContext: c });
  logger.error(`Unhandled Error: ${err.message}\n${err.stack}`);
  const requestId = c.get("requestId");
  return c.json({ error: "Internal Server Error", requestId }, 500);
});

// Get auth instance from container
const auth = container.resolve("auth");

// Asset proxy endpoint - must be before /api/auth/* wildcard
// Accepts URLs with or without file extensions: /proxy/:id/:slug or /proxy/:id/:slug.ext
app.get("/api/assets/proxy/:gameVersionId/:slug{.+}?", async (c) => {
  try {
    const gameVersionId = Number(c.req.param("gameVersionId"));
    let slug = c.req.param("slug");

    if (!slug) {
      return c.json({ error: "Asset slug is required" }, 400);
    }

    // Strip any file extension from the slug for lookup (both images and sounds)
    slug = slug.replace(/\.(jpg|jpeg|png|webp|gif|wav|mp3|ogg|m4a)$/i, "");

    const assetRepository = container.resolve("assetRepository");
    const assetSetRepository = container.resolve("assetSetRepository");
    const s3Service = container.resolve("s3Service");

    // Check game-specific assets first
    const gameAssets = await assetRepository.getAssetsForGameVersion(gameVersionId);
    const gameAsset = gameAssets.find((asset) => asset.slug === slug);

    if (gameAsset) {
      const urlParts = gameAsset.url.split("/");
      const key = urlParts.slice(3).join("/");
      const etag = `"${key}"`;

      if (c.req.header("If-None-Match") === etag) {
        return c.body(null, 304);
      }

      const signedUrl = await s3Service.generateSignedDownloadUrl(key, 3600);
      const response = await fetch(signedUrl);
      const arrayBuffer = await response.arrayBuffer();

      c.header("Content-Type", gameAsset.mimeType);
      c.header("Cache-Control", "public, max-age=3600, stale-while-revalidate=82800");
      c.header("ETag", etag);
      return c.body(new Uint8Array(arrayBuffer));
    }

    // Check asset sets (prefabs — immutable, cache aggressively)
    const linkedSets = await assetSetRepository.listForGameVersion(gameVersionId);

    for (const set of linkedSets) {
      const item = set.items.find((item) => item.slug === slug);
      if (item) {
        const key = `${set.basePrefix}/${item.filePath}`;
        const etag = `"${key}"`;

        if (c.req.header("If-None-Match") === etag) {
          return c.body(null, 304);
        }

        const metadata = await s3Service.getObjectMetadata(key);
        const contentType = metadata.contentType || "image/jpeg";

        const signedUrl = await s3Service.generateSignedDownloadUrl(key, 3600);
        const response = await fetch(signedUrl);
        const arrayBuffer = await response.arrayBuffer();

        c.header("Content-Type", contentType);
        c.header("Cache-Control", "public, max-age=3600, stale-while-revalidate=82800");
        c.header("ETag", etag);
        return c.body(new Uint8Array(arrayBuffer));
      }
    }

    logger.warn(`[ASSET PROXY] Not found: gameVersionId=${gameVersionId}, slug=${slug}`);
    return c.text("Asset not found", 404);
  } catch (error) {
    logger.error(`[ASSET PROXY] Error:`, error);
    captureErrorToSentry(error, { honoContext: c });
    return c.text("Internal server error", 500);
  }
});

app.route("/api/loom", loomRoutes);

app.all("/api/auth/error", async (c) => {
  return c.redirect(`${process.env.FRONTEND_URL}/authentication-error`);
});

// Better Auth API routes
app.all("/api/auth/*", async (c) => {
  return auth.handler(c.req.raw);
});

// External platform routes (Reddit, etc.)
app.route("/api/external", externalRoutes);

// Internal service-to-service routes (JOBS -> API)
app.route("/api/internal", internalRoutes);

// Authentication middleware for all RPC routes
app.use("/rpc/*", async (c, next) => {
  try {
    // Better Auth uses cookies, so pass the full raw request
    // This ensures cookies are properly read from the request
    const session = await auth.api.getSession({
      headers: c.req.raw.headers,
    });

    // Always store user in context (will be null/undefined for auth routes)
    if (session?.user) {
      logger.debug(`Auth successful for user: ${session.user.email} (ID: ${session.user.id})`);
      Sentry.setUser({
        id: session.user.id,
        email: session.user.email,
      });
    } else {
      const cookieHeader = c.req.header("cookie");
      logger.debug(`No session found - path: ${c.req.path}, cookies: ${cookieHeader || "none"}`);
    }
    c.set("user", normalizeSessionUser(session?.user as RequestContext["user"] | undefined));

    return next();
  } catch (error) {
    // Log auth failures for debugging but don't fail the request
    // Let oRPC protected routers handle authorization
    logger.debug(`Auth check failed - path: ${c.req.path}, error: ${error}`);
    c.set("user", undefined);
    return next();
  }
});

// Mount oRPC routes
const handler = new RPCHandler(router);

app.use("/rpc/*", async (c, next) => {
  const { matched, response } = await handler.handle(c.req.raw, {
    prefix: "/rpc",
    context: {
      cradle: container.cradle,
      user: c.get("user"),
      requestId: c.get("requestId"),
      clientIp: c.get("clientIp"),
      rpcPath: c.req.path,
    },
  });

  if (matched) {
    return c.newResponse(response.body, response);
  }

  await next();
});

// Health check endpoint
app.get("/health", (c) => c.json({ status: "ok" }));

// Deployment sync endpoint - triggers Inngest function registration after deploy
app.post("/deployment/sync", async (c) => {
  // Check auth if secret is configured
  const secret = process.env.DEPLOYMENT_SYNC_SECRET;
  if (secret && c.req.header("Authorization")?.replace("Bearer ", "") !== secret) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  try {
    const jobsPort = process.env.JOBS_PORT || "4445";
    const jobsUrl = process.env.JOBS_URL || `http://localhost:${jobsPort}`;
    const webhookUrl = `${jobsUrl}/api/inngest`;

    const res = await fetch(webhookUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "inngest/function.sync",
        data: { url: webhookUrl },
      }),
    });

    if (!res.ok) {
      const error = await res.text();
      logger.error(`Inngest sync failed: ${res.status} ${error}`);
      return c.json({ error: "Sync failed", details: error }, 500);
    }

    const result = await res.json();
    logger.info("Inngest sync completed", result);
    return c.json({ success: true, result });
  } catch (error) {
    logger.error("Deployment sync error:", error);
    captureErrorToSentry(error, { honoContext: c });
    return c.json({ error: "Sync failed" }, 500);
  }
});

const port = Number(process.env.PORT || 4444);
const useHttps = process.env.USE_HTTPS === "true";
const webPort = process.env.WEB_PORT || "5173";

/**
 * Start the API server.
 */
async function startServer() {
  // Initialize simulator (connect to Deno sidecar)
  const simulator = container.resolve("simulator");
  await simulator.initialize((error: Error) => {
    logger.error("Deno sidecar unreachable - crashing to trigger restart", {
      error: error.message,
    });
    Sentry.captureException(error, {
      tags: { component: "Simulator", operation: "healthCheck" },
    });
    // Crash the process so s6 can restart both services
    process.exit(1);
  });

  // Connect to LanceDB search index on startup
  const loomSearchService = container.resolve("loomSearchService");
  loomSearchService.connect().catch((error: unknown) => {
    logger.warn("Failed to connect to LanceDB search index on startup", { error });
  });

  if (useHttps) {
    // Use HTTPS with the same mkcert certificates as vite-plugin-mkcert
    const certPath = `${process.env.HOME}/.vite-plugin-mkcert`;
    const key = readFileSync(`${certPath}/dev.pem`);
    const cert = readFileSync(`${certPath}/cert.pem`);

    // Don't specify hostname - Node will listen on :: (dual-stack: IPv4 + IPv6)
    serve({
      fetch: app.fetch,
      port,
      createServer,
      serverOptions: {
        key,
        cert,
      },
    });

    logger.info(`🚀 API server running on https://localhost:${port}`);
    logger.info(`🌐 Web app at http://localhost:${webPort}`);
  } else {
    // Use HTTP for development
    // Don't specify hostname - Node will listen on :: (dual-stack: IPv4 + IPv6)
    serve({
      fetch: app.fetch,
      port,
    });

    logger.info(`🚀 API server running on http://localhost:${port}`);
    logger.info(`🌐 Web app at http://localhost:${webPort}`);
  }
}

// Start the server
startServer().catch((error) => {
  logger.error("Failed to start API server:", error);
  Sentry.captureException(error, {
    tags: { component: "Server", operation: "startup" },
  });
  process.exit(1);
});

async function gracefulShutdown(signal: string) {
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  const shutdownTimeout = setTimeout(() => {
    logger.warn("Graceful shutdown timed out after 5s, forcing exit");
    process.exit(1);
  }, 5000);

  try {
    // Shutdown simulator (stops worker pool)
    const simulator = container.resolve("simulator");
    await simulator.shutdown();

    // Close Redis connections
    const redis = container.resolve("redis");
    const sharedRedisSubscriber = container.resolve("sharedRedisSubscriber");
    const agentSessionStreamReader = container.resolve("agentSessionStreamReader");

    await agentSessionStreamReader.shutdown();
    await Promise.all([redis.quit(), sharedRedisSubscriber.cleanup()]);
    logger.debug("Redis connections closed");

    // Close database connection pool
    await database.destroy();
    logger.debug("Database connection pool closed");

    // Flush Sentry
    await Sentry.close(2000);
    logger.debug("Graceful shutdown complete");
  } catch (error) {
    logger.error("Error during graceful shutdown:", error);
  }

  clearTimeout(shutdownTimeout);
  process.exit(0);
}

if (process.env.NODE_ENV === "production") {
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
}
