import crypto from "node:crypto";
import { logger } from "@fifth-door/logger";
import type { MatchEvent } from "@fifth-door/loom-events";
import type Redis from "ioredis";
import type { SharedRedisSubscriber } from "./SharedRedisSubscriber";

const AGENT_SESSION_CHANNEL_PREFIX = "agent:session:";
const AGENT_SESSION_STREAM_PREFIX = "stream:agent:session:";
const AGENT_SESSION_STREAM_MAX_LEN = "5000";
const AGENT_SESSION_STREAM_TTL_SECONDS = 60 * 60 * 24;
const AGENT_SESSION_STREAM_TTL_REFRESH_INTERVAL_MS = 60_000;

/** Event broadcast on a session channel for game editing/generation. */
export interface SessionChannelEvent {
  type: string;
  data: unknown;
  gameId: number;
  timestamp: string;
}

/** Generic event for any channel */
export interface ChannelEvent {
  type: string;
  data?: Record<string, unknown>;
  timestamp: string;
}

/** Progress data stored in Redis for polling */
export interface MatchProgress {
  stage: string;
  message: string;
  timestamp: string;
}

export function isAgentSessionChannel(channel: string): boolean {
  return channel.startsWith(AGENT_SESSION_CHANNEL_PREFIX);
}

export function channelToAgentSessionStreamKey(channel: string): string | null {
  if (!isAgentSessionChannel(channel)) {
    return null;
  }

  const sessionId = channel.slice(AGENT_SESSION_CHANNEL_PREFIX.length);
  if (!sessionId || sessionId.includes(":")) {
    return null;
  }

  return `${AGENT_SESSION_STREAM_PREFIX}${sessionId}`;
}

export function agentSessionControlChannel(sessionId: string): string {
  return `agent:session:${sessionId}:control`;
}

export class MatchEventBroadcaster {
  private activeMatchSubscriptions = new Map<number, Set<string>>();
  private activeGameSubscriptions = new Map<number, Set<string>>();
  private streamExpiryRefreshAt = new Map<string, number>();

  constructor(
    private sharedRedisSubscriber: SharedRedisSubscriber,
    private redis: Redis,
  ) {}

  /**
   * Broadcast an event to all clients subscribed to a match
   */
  async broadcastMatchEvent(matchId: number, event: Omit<MatchEvent, "matchId" | "timestamp">) {
    const matchEvent = {
      ...event,
      matchId,
      timestamp: new Date().toISOString(),
    } as MatchEvent;

    const channel = `match:${matchId}`;

    await this.redis.publish(channel, JSON.stringify(matchEvent));
  }

  /**
   * Publish an event to a specific player in a match
   */
  async publishToPlayer(
    matchId: number,
    playerSlot: number,
    event: Omit<MatchEvent, "matchId" | "timestamp">,
  ) {
    const matchEvent = {
      ...event,
      matchId,
      timestamp: new Date().toISOString(),
    } as MatchEvent;

    const channel = `match:${matchId}:player:${playerSlot}`;

    await this.redis.publish(channel, JSON.stringify(matchEvent));
  }

  /**
   * Broadcast an event to all clients subscribed to a lobby
   */
  async broadcastLobbyEvent(lobbyId: number, event: Omit<ChannelEvent, "timestamp">) {
    const channelEvent: ChannelEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };

    const channel = `lobby:${lobbyId}`;

    await this.redis.publish(channel, JSON.stringify(channelEvent));
  }

  /**
   * Broadcast an event to all clients subscribed to a game
   */
  async broadcastGameEvent(
    gameId: number,
    event: Omit<SessionChannelEvent, "gameId" | "timestamp">,
  ) {
    const gameEvent: SessionChannelEvent = {
      ...event,
      gameId,
      timestamp: new Date().toISOString(),
    };

    const channel = `game:${gameId}`;

    await this.redis.publish(channel, JSON.stringify(gameEvent));
  }

  /**
   * Subscribe to match events for SSE streaming
   */
  async subscribeToMatch(
    matchId: number,
    onEvent: (event: MatchEvent) => void,
  ): Promise<() => void> {
    const channel = `match:${matchId}`;
    const handlerId = crypto.randomUUID();

    if (!this.activeMatchSubscriptions.has(matchId)) {
      this.activeMatchSubscriptions.set(matchId, new Set());
    }

    this.activeMatchSubscriptions.get(matchId)!.add(handlerId);

    const unsubscribe = await this.sharedRedisSubscriber.subscribeToChannel(
      channel,
      handlerId,
      (message: string) => {
        try {
          const event = JSON.parse(message) as MatchEvent;
          onEvent(event);
        } catch (error) {
          logger.error("Error parsing match event:", error);
        }
      },
    );

    // Return unsubscribe function
    return async () => {
      unsubscribe();
      const subscriptions = this.activeMatchSubscriptions.get(matchId);
      if (subscriptions) {
        subscriptions.delete(handlerId);
        if (subscriptions.size === 0) {
          this.activeMatchSubscriptions.delete(matchId);
        }
      }
    };
  }

  /**
   * Subscribe to game events for SSE streaming
   */
  async subscribeToGame(
    gameId: number,
    onEvent: (event: SessionChannelEvent) => void,
  ): Promise<() => void> {
    const channel = `game:${gameId}`;
    const handlerId = crypto.randomUUID();

    if (!this.activeGameSubscriptions.has(gameId)) {
      this.activeGameSubscriptions.set(gameId, new Set());
    }

    this.activeGameSubscriptions.get(gameId)!.add(handlerId);

    const unsubscribe = await this.sharedRedisSubscriber.subscribeToChannel(
      channel,
      handlerId,
      (message: string) => {
        try {
          const event = JSON.parse(message) as SessionChannelEvent;
          onEvent(event);
        } catch (error) {
          logger.error("Error parsing game event:", error);
        }
      },
    );

    // Return unsubscribe function
    return async () => {
      unsubscribe();
      const subscriptions = this.activeGameSubscriptions.get(gameId);
      if (subscriptions) {
        subscriptions.delete(handlerId);
        if (subscriptions.size === 0) {
          this.activeGameSubscriptions.delete(gameId);
        }
      }
    };
  }

  /**
   * Subscribe to player-specific match events for SSE streaming
   */
  async subscribeToMatchAsPlayer(
    matchId: number,
    playerSlot: number,
    onEvent: (event: MatchEvent) => void,
  ): Promise<() => void> {
    const generalChannel = `match:${matchId}`;
    const playerChannel = `match:${matchId}:player:${playerSlot}`;
    const handlerId = crypto.randomUUID();

    if (!this.activeMatchSubscriptions.has(matchId)) {
      this.activeMatchSubscriptions.set(matchId, new Set());
    }

    this.activeMatchSubscriptions.get(matchId)!.add(handlerId);

    const eventHandler = (message: string) => {
      try {
        const event = JSON.parse(message) as MatchEvent;
        onEvent(event);
      } catch (error) {
        logger.error("Error parsing match event:", error);
      }
    };

    // Subscribe to both general match events and player-specific events
    const unsubscribeGeneral = await this.sharedRedisSubscriber.subscribeToChannel(
      generalChannel,
      `${handlerId}:general`,
      eventHandler,
    );

    const unsubscribePlayer = await this.sharedRedisSubscriber.subscribeToChannel(
      playerChannel,
      `${handlerId}:player`,
      eventHandler,
    );

    // Return unsubscribe function that cleans up both subscriptions
    return async () => {
      unsubscribeGeneral();
      unsubscribePlayer();
      const subscriptions = this.activeMatchSubscriptions.get(matchId);
      if (subscriptions) {
        subscriptions.delete(handlerId);
        if (subscriptions.size === 0) {
          this.activeMatchSubscriptions.delete(matchId);
        }
      }
    };
  }

  /**
   * Publish an event to any channel (generic)
   */
  async publish(channel: string, event: Omit<ChannelEvent, "timestamp">) {
    const channelEvent: ChannelEvent = {
      ...event,
      timestamp: new Date().toISOString(),
    };

    const streamKey = channelToAgentSessionStreamKey(channel);
    if (streamKey) {
      await this.redis.xadd(
        streamKey,
        "MAXLEN",
        "~",
        AGENT_SESSION_STREAM_MAX_LEN,
        "*",
        "payload",
        JSON.stringify(channelEvent),
      );

      const now = Date.now();
      const nextRefreshAt = this.streamExpiryRefreshAt.get(streamKey) ?? 0;
      if (now >= nextRefreshAt) {
        await this.redis.expire(streamKey, AGENT_SESSION_STREAM_TTL_SECONDS);
        this.streamExpiryRefreshAt.set(
          streamKey,
          now + AGENT_SESSION_STREAM_TTL_REFRESH_INTERVAL_MS,
        );
      }
      return;
    }

    await this.redis.publish(channel, JSON.stringify(channelEvent));
  }

  /**
   * Subscribe to any channel (generic)
   */
  async subscribe(channel: string, onEvent: (event: ChannelEvent) => void): Promise<() => void> {
    const handlerId = crypto.randomUUID();

    const unsubscribe = await this.sharedRedisSubscriber.subscribeToChannel(
      channel,
      handlerId,
      (message: string) => {
        try {
          const event = JSON.parse(message) as ChannelEvent;
          onEvent(event);
        } catch (error) {
          logger.error("Error parsing channel event:", error);
        }
      },
    );

    return async () => {
      unsubscribe();
    };
  }

  /**
   * Store action progress for a match (for polling by clients without SSE).
   * Progress auto-expires after 60 seconds.
   */
  async setMatchProgress(matchId: number, stage: string, message: string): Promise<void> {
    const key = `match:${matchId}:progress`;
    const progress: MatchProgress = {
      stage,
      message,
      timestamp: new Date().toISOString(),
    };
    // Store with 60 second TTL - progress should be polled within this window
    await this.redis.set(key, JSON.stringify(progress), "EX", 60);
  }

  /**
   * Get current action progress for a match.
   * Returns null if no progress is stored (action completed or not started).
   */
  async getMatchProgress(matchId: number): Promise<MatchProgress | null> {
    const key = `match:${matchId}:progress`;
    const data = await this.redis.get(key);
    if (!data) {
      return null;
    }
    try {
      return JSON.parse(data) as MatchProgress;
    } catch {
      return null;
    }
  }

  /**
   * Clear action progress for a match (called when action completes).
   */
  async clearMatchProgress(matchId: number): Promise<void> {
    const key = `match:${matchId}:progress`;
    await this.redis.del(key);
  }

  /**
   * Get subscription statistics
   */
  getSubscriptionStats() {
    const stats = this.sharedRedisSubscriber.getConnectionStats();
    const totalMatchSubscriptions = Array.from(this.activeMatchSubscriptions.values()).reduce(
      (total, subs) => total + subs.size,
      0,
    );
    const totalGameSubscriptions = Array.from(this.activeGameSubscriptions.values()).reduce(
      (total, subs) => total + subs.size,
      0,
    );

    return {
      ...stats,
      activeMatches: this.activeMatchSubscriptions.size,
      activeGames: this.activeGameSubscriptions.size,
      totalMatchSubscriptions,
      totalGameSubscriptions,
      totalSubscriptions: totalMatchSubscriptions + totalGameSubscriptions,
    };
  }

  /**
   * Cleanup all connections
   */
  async cleanup() {
    this.activeMatchSubscriptions.clear();
    this.activeGameSubscriptions.clear();
  }
}
