import { logger } from "@fifth-door/logger";
import type { AvailableAction } from "@fifth-door/loom";
import type { MatchChannelEvent } from "@fifth-door/loom-events";

const API_PORT = process.env.VITE_API_PORT || "4444";
const API_URL = process.env.INTERNAL_API_URL || `http://localhost:${API_PORT}`;
const API_SECRET = process.env.INTERNAL_API_SECRET;

interface BotActionsResponse {
  gameState: Record<string, unknown>;
  actions: AvailableAction[];
}

interface ExecuteActionResult {
  success: boolean;
  message?: string;
  gameState?: Record<string, unknown> | null;
  events?: MatchChannelEvent[];
}

async function makeInternalRequest<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
  const isProduction = process.env.NODE_ENV === "production";
  if (isProduction && !API_SECRET) {
    throw new Error("INTERNAL_API_SECRET not configured");
  }

  const url = `${API_URL}/api/internal${endpoint}`;
  logger.debug(`Internal API request: ${endpoint}`, { matchId: body.matchId });

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (API_SECRET) {
    headers["X-Internal-Secret"] = API_SECRET;
  }

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    logger.error(`Internal API request failed: ${endpoint}`, {
      status: res.status,
      body: errorBody,
    });
    throw new Error(`Internal API request failed: ${res.status} - ${errorBody}`);
  }

  return res.json() as Promise<T>;
}

export async function getBotActions(
  matchId: number,
  playerId: number,
): Promise<BotActionsResponse> {
  return makeInternalRequest<BotActionsResponse>("/bot/get-actions", { matchId, playerId });
}

export async function executeAction(
  matchId: number,
  playerId: number,
  actionName: string,
  params: Record<string, unknown>,
): Promise<ExecuteActionResult> {
  return makeInternalRequest<ExecuteActionResult>("/bot/execute-action", {
    matchId,
    playerId,
    actionName,
    params,
  });
}

export async function notifyBotCapReached(matchId: number): Promise<void> {
  try {
    await makeInternalRequest<{ success: boolean }>("/bot/notify-cap-reached", { matchId });
  } catch (error) {
    logger.warn("Failed to notify bot cap reached", {
      matchId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
