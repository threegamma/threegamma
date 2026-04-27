import { logger } from "@fifth-door/logger";
import { Hono } from "hono";
import { z } from "zod";
import { container } from "../container";
import { captureErrorToSentry } from "../lib/sentry";

export const internalRoutes = new Hono();

const GetBotActionsSchema = z.object({
  matchId: z.number(),
  playerId: z.number(),
});

const ExecuteActionSchema = z.object({
  matchId: z.number(),
  playerId: z.number(),
  actionName: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

internalRoutes.use("/*", async (c, next) => {
  const isProduction = process.env.NODE_ENV === "production";
  const secret = c.req.header("X-Internal-Secret");
  const expected = process.env.INTERNAL_API_SECRET;

  if (isProduction) {
    if (!expected) {
      logger.error("INTERNAL_API_SECRET not configured");
      return c.json({ error: "Internal API not configured" }, 500);
    }

    if (secret !== expected) {
      logger.warn("Internal route accessed with invalid secret", {
        path: c.req.path,
        method: c.req.method,
      });
      return c.json({ error: "Unauthorized" }, 401);
    }
  }

  await next();
});

internalRoutes.post("/bot/get-actions", async (c) => {
  try {
    const body = await c.req.json();
    const parsed = GetBotActionsSchema.safeParse(body);

    if (!parsed.success) {
      return c.json({ error: "Invalid request", details: z.treeifyError(parsed.error) }, 400);
    }

    const { matchId, playerId } = parsed.data;
    const simulator = container.resolve("simulator");

    const { gameState, actions } = await simulator.getBotActions({ matchId, playerSlot: playerId });
    return c.json({ gameState, actions });
  } catch (error) {
    logger.error("Failed to get bot actions", {
      error: error instanceof Error ? error.message : String(error),
    });
    captureErrorToSentry(error, { handler: "internal.getBotActions" });
    return c.json(
      { error: error instanceof Error ? error.message : "Failed to get bot actions" },
      500,
    );
  }
});

internalRoutes.post("/bot/execute-action", async (c) => {
  try {
    const body = await c.req.json();
    const parsed = ExecuteActionSchema.safeParse(body);

    if (!parsed.success) {
      return c.json({ error: "Invalid request", details: z.treeifyError(parsed.error) }, 400);
    }

    const { matchId, playerId, actionName, params } = parsed.data;
    const matchActionService = container.resolve("matchActionService");

    const result = await matchActionService.executeAction({
      matchId,
      playerSlot: playerId,
      actionName,
      params,
      skipBotTurnTrigger: true,
    });

    return c.json(result);
  } catch (error) {
    logger.error("Failed to execute action", {
      error: error instanceof Error ? error.message : String(error),
    });
    captureErrorToSentry(error, { handler: "internal.executeAction" });
    return c.json(
      { error: error instanceof Error ? error.message : "Failed to execute action" },
      500,
    );
  }
});

const NotifyBotCapSchema = z.object({
  matchId: z.number(),
});

internalRoutes.post("/bot/notify-cap-reached", async (c) => {
  try {
    const body = await c.req.json();
    const parsed = NotifyBotCapSchema.safeParse(body);

    if (!parsed.success) {
      return c.json({ error: "Invalid request", details: z.treeifyError(parsed.error) }, 400);
    }

    const { matchId } = parsed.data;
    const matchEventBroadcaster = container.resolve("matchEventBroadcaster");

    await matchEventBroadcaster.broadcastMatchEvent(matchId, {
      type: "bot_cap_reached",
      data: { matchId },
    });

    logger.info("Bot cap reached notification sent", { matchId });
    return c.json({ success: true });
  } catch (error) {
    logger.error("Failed to notify bot cap reached", {
      error: error instanceof Error ? error.message : String(error),
    });
    captureErrorToSentry(error, { handler: "internal.notifyBotCapReached" });
    return c.json(
      { error: error instanceof Error ? error.message : "Failed to notify bot cap reached" },
      500,
    );
  }
});
