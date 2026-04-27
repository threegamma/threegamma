/**
 * Service Heartbeat
 *
 * Inngest cron function that runs every 5 minutes to verify the background-jobs
 * service is reachable and its core dependencies (DB, Redis, Deno) are healthy.
 *
 * If this function fails to start (start timeout), it means Inngest cannot reach
 * the background-jobs service -- the HealthChecks.io ping will stop arriving and
 * trigger an external alert.
 *
 * If dependencies are unhealthy but the service is reachable, a Slack alert is sent.
 */

import type { KyselyDatabase } from "@fifth-door/db";
import { logger } from "@fifth-door/logger";
import type { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import { slack } from "@fifth-door/utils";
import type Redis from "ioredis";
import { inngest } from "../client";

const HEALTH_CHECK_HEARTBEAT_URL = process.env.HEALTH_CHECK_HEARTBEAT_URL;

type CheckResult = { status: "ok" | "error"; latencyMs?: number; error?: string };

async function checkDatabase(database: KyselyDatabase): Promise<CheckResult> {
  try {
    const start = Date.now();
    await database.selectFrom("games").select("id").limit(1).execute();
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message : String(err) };
  }
}

async function checkRedis(redis: Redis): Promise<CheckResult> {
  try {
    const start = Date.now();
    await redis.ping();
    return { status: "ok", latencyMs: Date.now() - start };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message : String(err) };
  }
}

function checkDenoPool(denoPool: DenoPoolManager | undefined): CheckResult {
  try {
    if (!denoPool) {
      return { status: "error", error: "Deno pool not registered" };
    }
    const stats = denoPool.getStats();
    if (!stats.connected) {
      return { status: "error", error: "Deno sidecar not connected" };
    }
    if (!stats.ready) {
      return { status: "error", error: "Deno sidecar connected but not ready" };
    }
    return { status: "ok" };
  } catch (err) {
    return { status: "error", error: err instanceof Error ? err.message : String(err) };
  }
}

export const serviceHeartbeat = inngest.createFunction(
  {
    id: "service-heartbeat",
    name: "Service Heartbeat",
    retries: 0,
    timeouts: {
      start: "30s",
      finish: "30s",
    },
  },
  process.env.NODE_ENV === "production"
    ? { cron: "*/5 * * * *" } // Every 5 minutes in production
    : { event: "service.heartbeat" }, // Event-based in dev
  async ({ container, step }) => {
    const results = await step.run("check-dependencies", async () => ({
      database: await checkDatabase(container.cradle.database),
      redis: await checkRedis(container.cradle.redis),
      deno: checkDenoPool(container.cradle.denoPool),
    }));

    // Check if any dependency failed
    const failedChecks = Object.entries(results).filter(([, v]) => v.status === "error");

    if (failedChecks.length > 0) {
      const failedNames = failedChecks.map(([name]) => name).join(", ");
      logger.warn("Heartbeat: some dependencies unhealthy", { results });

      await slack.notifyEngineeringAlerts({
        title: "Background Jobs Dependency Unhealthy",
        message: `Heartbeat detected unhealthy dependencies: *${failedNames}*\n\n${failedChecks
          .map(([name, check]) => `- *${name}:* ${check.error}`)
          .join("\n")}`,
        service: "background-jobs",
        severity: "warning",
        context: {
          failedDependencies: failedNames,
        },
      });
    } else {
      logger.info("Heartbeat: all dependencies healthy", { results });
    }

    // Ping HealthChecks.io to signal the service is alive and reachable.
    // If this ping stops arriving, HealthChecks.io alerts externally.
    if (HEALTH_CHECK_HEARTBEAT_URL) {
      logger.debug("Pinging HealthChecks.io endpoint", { url: HEALTH_CHECK_HEARTBEAT_URL });
      await fetch(HEALTH_CHECK_HEARTBEAT_URL).catch((err) => {
        logger.warn("Failed to ping HealthChecks.io", { error: String(err) });
      });
    }

    return { success: true, results };
  },
);
