/**
 * Shared Worker for unified SSE connection management.
 *
 * This worker maintains a single SSE connection to the server and multiplexes
 * events to all connected browser tabs. It is intentionally "dumb" - it only
 * routes events without any business logic. All event handling happens in the
 * React hooks in each tab.
 *
 * Message Protocol:
 *
 * Tab → Worker:
 *   { type: "subscribe", channels: ChannelSpec[] }
 *   { type: "unsubscribe", channels: ChannelSpec[] }
 *
 * Worker → Tab:
 *   { type: "event", channel: string, data: unknown }
 *   { type: "connected" }
 *   { type: "disconnected" }
 *   { type: "error", message: string }
 */

import type { router } from "@fifth-door/api/routers/index";
import type { ChannelSpec } from "@fifth-door/schemas";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";

// Messages from tabs to worker
interface SubscribeMessage {
  type: "subscribe";
  channels: ChannelSpec[];
}

interface UnsubscribeMessage {
  type: "unsubscribe";
  channels: ChannelSpec[];
}

type TabToWorkerMessage = SubscribeMessage | UnsubscribeMessage;

// Messages from worker to tabs
interface EventMessage {
  type: "event";
  channel: string;
  data: unknown;
}

interface ConnectedMessage {
  type: "connected";
}

interface DisconnectedMessage {
  type: "disconnected";
}

interface ErrorMessage {
  type: "error";
  message: string;
}

type WorkerToTabMessage = EventMessage | ConnectedMessage | DisconnectedMessage | ErrorMessage;

// Tab connection tracking
interface TabConnection {
  port: MessagePort;
  channels: Set<string>;
}

interface StreamEvent {
  channel: string;
  eventId?: string;
  type: string;
}

// Get API URL - in the worker context, derive from self.location like the main app
function getApiUrl(): string {
  if (import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }

  const { protocol, hostname } = self.location;
  const isLocalDev =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "10.0.2.2" ||
    hostname.startsWith("192.168.");

  if (isLocalDev) {
    const apiPort = import.meta.env?.VITE_API_PORT || "4444";
    return `${protocol}//${hostname}:${apiPort}`;
  }

  return self.location.origin;
}

// Create oRPC client for the worker
const link = new RPCLink({
  url: `${getApiUrl()}/rpc`,
  headers: async () => ({}),
  fetch: async (request, init) => {
    return globalThis.fetch(request, { ...init, credentials: "include" });
  },
});

const orpcClient: RouterClient<typeof router> = createORPCClient(link);

// Convert channel spec to Redis channel name (must match server's channelSpecToRedisChannel)
function channelSpecToRedisChannel(spec: ChannelSpec): string {
  switch (spec.type) {
    case "match":
      return `match:${spec.id}`;
    case "match-player":
      return `match:${spec.id}:player:${spec.playerSlot}`;
    case "lobby":
      return `lobby:${spec.id}`;
    case "game":
      return `game:${spec.id}`;
    case "agent-session":
      return `agent:session:${spec.id}`;
  }
}

// Convert channel spec to string key for internal tracking
function channelSpecToKey(spec: ChannelSpec): string {
  // Use Redis channel format so events can be matched
  return channelSpecToRedisChannel(spec);
}

// Worker state
const connections: TabConnection[] = [];
const channelRefCounts = new Map<string, number>();
let currentAbortController: AbortController | null = null;
let currentChannelsKey = "";
let isConnected = false;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
const lastEventIdsByChannel = new Map<string, string>();

// Broadcast message to all connected tabs
function broadcast(message: WorkerToTabMessage): void {
  for (const conn of connections) {
    conn.port.postMessage(message);
  }
}

// Broadcast event to tabs subscribed to a specific channel
function broadcastEvent(channel: string, data: unknown): void {
  for (const conn of connections) {
    let shouldSend = conn.channels.has(channel);

    // match:123 events should go to tabs subscribed to match-player:123:*
    if (!shouldSend && channel.startsWith("match:")) {
      const matchId = channel.split(":")[1];
      for (const subChannel of conn.channels) {
        if (subChannel.startsWith(`match:${matchId}:player:`)) {
          shouldSend = true;
          break;
        }
      }
    }

    if (shouldSend) {
      conn.port.postMessage({ type: "event", channel, data } satisfies EventMessage);
    }
  }
}

// Parse Redis channel name back to ChannelSpec
function parseRedisChannel(channel: string): ChannelSpec | null {
  // match:123
  if (channel.startsWith("match:") && !channel.includes(":player:")) {
    const id = Number.parseInt(channel.slice(6), 10);
    return { type: "match", id };
  }
  // match:123:player:1
  if (channel.includes(":player:")) {
    const parts = channel.split(":");
    return {
      type: "match-player",
      id: Number.parseInt(parts[1], 10),
      playerSlot: Number.parseInt(parts[3], 10),
    };
  }
  // lobby:123
  if (channel.startsWith("lobby:")) {
    const id = Number.parseInt(channel.slice(6), 10);
    return { type: "lobby", id };
  }
  // game:123
  if (channel.startsWith("game:")) {
    const id = Number.parseInt(channel.slice(5), 10);
    return { type: "game", id };
  }
  // agent:session:public-id
  if (channel.startsWith("agent:session:")) {
    const id = channel.slice(14);
    if (!id || id.includes(":")) {
      return null;
    }
    return { type: "agent-session", id };
  }
  return null;
}

// Get aggregated channels from all connections
function getAggregatedChannels(): ChannelSpec[] {
  const channelMap = new Map<string, ChannelSpec>();

  for (const conn of connections) {
    for (const key of conn.channels) {
      if (!channelMap.has(key)) {
        const spec = parseRedisChannel(key);
        if (spec) {
          channelMap.set(key, spec);
        }
      }
    }
  }

  return Array.from(channelMap.values());
}

// Calculate backoff delay for reconnection
function calculateBackoff(attempt: number): number {
  const baseDelay = 1000;
  const maxDelay = 30000;
  return Math.min(baseDelay * 2 ** attempt, maxDelay);
}

function parseStreamId(value: string): { milliseconds: bigint; sequence: bigint } | null {
  const parts = value.split("-");
  if (parts.length !== 2) {
    return null;
  }

  try {
    return {
      milliseconds: BigInt(parts[0]),
      sequence: BigInt(parts[1]),
    };
  } catch {
    return null;
  }
}

function compareStreamIds(a: string, b: string): number {
  const parsedA = parseStreamId(a);
  const parsedB = parseStreamId(b);

  if (!parsedA || !parsedB) {
    return a.localeCompare(b);
  }

  if (parsedA.milliseconds > parsedB.milliseconds) {
    return 1;
  }
  if (parsedA.milliseconds < parsedB.milliseconds) {
    return -1;
  }
  if (parsedA.sequence > parsedB.sequence) {
    return 1;
  }
  if (parsedA.sequence < parsedB.sequence) {
    return -1;
  }
  return 0;
}

function shouldDeliverEvent(event: StreamEvent): boolean {
  if (!event.channel || !event.eventId) {
    return true;
  }

  const previousEventId = lastEventIdsByChannel.get(event.channel);
  if (!previousEventId) {
    lastEventIdsByChannel.set(event.channel, event.eventId);
    return true;
  }

  const comparison = compareStreamIds(event.eventId, previousEventId);
  if (comparison > 0) {
    lastEventIdsByChannel.set(event.channel, event.eventId);
    return true;
  }

  return false;
}

function buildResumeFrom(channels: ChannelSpec[]): Record<string, string> {
  const resumeFrom: Record<string, string> = {};

  for (const channelSpec of channels) {
    const channel = channelSpecToRedisChannel(channelSpec);
    const eventId = lastEventIdsByChannel.get(channel);
    if (eventId) {
      resumeFrom[channel] = eventId;
    }
  }

  return resumeFrom;
}

// Iterate events from an SSE stream.
async function runStream(channels: ChannelSpec[], controller: AbortController): Promise<void> {
  const resumeFrom = buildResumeFrom(channels);
  const stream = await orpcClient.events.subscribe(
    {
      channels,
      resumeFrom: Object.keys(resumeFrom).length > 0 ? resumeFrom : undefined,
    },
    { signal: controller.signal },
  );

  for await (const event of stream) {
    if (controller.signal.aborted || !event) break;

    if (event.type === "connection") {
      console.log("[SSE Worker] Connected to unified SSE");
      reconnectAttempt = 0;
      if (!isConnected) {
        isConnected = true;
        broadcast({ type: "connected" });
      }
    } else if ("channel" in event && event.channel) {
      if (shouldDeliverEvent(event as StreamEvent)) {
        broadcastEvent(event.channel, event);
      }
    }
  }
}

// Synchronous entry point for (re)connecting. Owns all shared state transitions.
function restartConnection(): void {
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }

  const channels = getAggregatedChannels();

  if (channels.length === 0) {
    if (currentAbortController) {
      currentAbortController.abort();
      currentAbortController = null;
    }
    if (currentChannelsKey !== "") {
      currentChannelsKey = "";
      isConnected = false;
      broadcast({ type: "disconnected" });
    }
    return;
  }

  const channelsKey = channels.map(channelSpecToKey).sort().join(",");
  if (channelsKey === currentChannelsKey) return;

  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }

  currentChannelsKey = channelsKey;
  const controller = new AbortController();
  currentAbortController = controller;

  runStream(channels, controller).then(
    () => {
      if (currentAbortController !== controller) return;
      currentAbortController = null;
      console.log("[SSE Worker] Stream ended");
      currentChannelsKey = "";
      isConnected = false;
      broadcast({ type: "disconnected" });
      scheduleReconnect();
    },
    (error) => {
      if (currentAbortController !== controller) return;
      currentAbortController = null;
      if (error instanceof Error && error.name === "AbortError") return;
      console.error("[SSE Worker] Connection error:", error);
      currentChannelsKey = "";
      isConnected = false;
      broadcast({
        type: "error",
        message: error instanceof Error ? error.message : "Connection failed",
      });
      scheduleReconnect();
    },
  );
}

// Schedule reconnection with backoff
function scheduleReconnect(): void {
  if (reconnectTimeout) return;
  if (getAggregatedChannels().length === 0) return;

  const delay = calculateBackoff(reconnectAttempt);
  console.log(`[SSE Worker] Reconnecting in ${delay}ms (attempt ${reconnectAttempt + 1})`);

  reconnectTimeout = setTimeout(() => {
    reconnectTimeout = null;
    reconnectAttempt++;
    restartConnection();
  }, delay);
}

// Handle messages from a tab
function handleMessage(conn: TabConnection, message: TabToWorkerMessage): void {
  if (message.type === "subscribe") {
    let channelsChanged = false;

    for (const spec of message.channels) {
      const key = channelSpecToKey(spec);
      if (!conn.channels.has(key)) {
        conn.channels.add(key);
        channelRefCounts.set(key, (channelRefCounts.get(key) || 0) + 1);
        channelsChanged = true;
      }
    }

    if (channelsChanged) {
      restartConnection();
    }
  } else if (message.type === "unsubscribe") {
    let channelsChanged = false;

    for (const spec of message.channels) {
      const key = channelSpecToKey(spec);
      if (conn.channels.has(key)) {
        conn.channels.delete(key);
        const count = (channelRefCounts.get(key) || 1) - 1;
        if (count <= 0) {
          channelRefCounts.delete(key);
          channelsChanged = true;
        } else {
          channelRefCounts.set(key, count);
        }
      }
    }

    if (channelsChanged) {
      restartConnection();
    }
  }
}

// Handle tab disconnection
function handleDisconnect(conn: TabConnection): void {
  const index = connections.indexOf(conn);
  if (index !== -1) {
    connections.splice(index, 1);
  }

  // Decrement ref counts for all channels this tab was subscribed to
  let channelsChanged = false;
  for (const key of conn.channels) {
    const count = (channelRefCounts.get(key) || 1) - 1;
    if (count <= 0) {
      channelRefCounts.delete(key);
      channelsChanged = true;
    } else {
      channelRefCounts.set(key, count);
    }
  }

  if (channelsChanged) {
    restartConnection();
  }

  if (connections.length === 0) {
    lastEventIdsByChannel.clear();
  }
}

// Handle new tab connections
// @ts-expect-error - SharedWorkerGlobalScope types
self.onconnect = (event: MessageEvent) => {
  const port = event.ports[0];
  const conn: TabConnection = { port, channels: new Set() };
  connections.push(conn);

  console.log(`[SSE Worker] Tab connected. ${connections.length} tabs total.`);

  port.onmessage = (e: MessageEvent<TabToWorkerMessage>) => {
    handleMessage(conn, e.data);
  };

  port.onmessageerror = () => {
    handleDisconnect(conn);
  };

  port.start();
};
