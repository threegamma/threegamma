/**
 * Shared SSE utilities for communicating with the SSE Shared Worker.
 */

// Channel specification - matches the server schema
export interface ChannelSpec {
  type: "match" | "match-player" | "lobby" | "game" | "agent-session";
  id: number | string;
  playerSlot?: number;
}

// Messages from tabs to worker
export interface SubscribeMessage {
  type: "subscribe";
  channels: ChannelSpec[];
}

export interface UnsubscribeMessage {
  type: "unsubscribe";
  channels: ChannelSpec[];
}

export type TabToWorkerMessage = SubscribeMessage | UnsubscribeMessage;

// Messages from worker to tabs
export interface EventMessage {
  type: "event";
  channel: string;
  data: unknown;
}

export interface ConnectedMessage {
  type: "connected";
}

export interface DisconnectedMessage {
  type: "disconnected";
}

export interface ErrorMessage {
  type: "error";
  message: string;
}

export type WorkerToTabMessage =
  | EventMessage
  | ConnectedMessage
  | DisconnectedMessage
  | ErrorMessage;

// Singleton worker instance
let sharedWorker: SharedWorker | null = null;

/**
 * Check if SharedWorker is supported in the current environment.
 */
export function supportsSharedWorker(): boolean {
  return typeof SharedWorker !== "undefined";
}

/**
 * Get or create the shared SSE worker instance.
 * Returns null if SharedWorker is not supported.
 */
export function getSSEWorker(): SharedWorker | null {
  if (!supportsSharedWorker()) {
    return null;
  }

  if (!sharedWorker) {
    sharedWorker = new SharedWorker(new URL("../workers/sse-worker.ts", import.meta.url), {
      type: "module",
      name: "fifth-door-sse",
    });
  }

  return sharedWorker;
}

/**
 * Convert a channel spec to a string key for comparison.
 */
export function channelSpecToKey(spec: ChannelSpec): string {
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

/**
 * Compare two arrays of channel specs for equality.
 */
export function channelsEqual(a: ChannelSpec[], b: ChannelSpec[]): boolean {
  if (a.length !== b.length) return false;
  const aKeys = new Set(a.map(channelSpecToKey));
  return b.every((spec) => aKeys.has(channelSpecToKey(spec)));
}
