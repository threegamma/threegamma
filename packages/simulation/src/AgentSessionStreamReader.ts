import crypto from "node:crypto";
import { logger } from "@fifth-door/logger";
import type Redis from "ioredis";

type StreamReadResult = [string, [string, string[]][]][];

interface StreamSubscriber {
  callback: (eventId: string, fields: string[]) => void;
}

interface StreamEntry {
  cursor: string;
  subscribers: Map<string, StreamSubscriber>;
}

/**
 * Centralized reader for agent-session Redis Streams. Multiplexes all active
 * stream subscriptions into a single `XREAD BLOCK` call so only one Redis
 * connection is held regardless of how many concurrent SSE clients exist.
 */
export class AgentSessionStreamReader {
  private streams = new Map<string, StreamEntry>();
  private running = false;
  private readLoopPromise: Promise<void> | null = null;
  private readonly BLOCK_MS = 2000;
  private readonly BATCH_SIZE = 100;

  constructor(private redis: Redis) {}

  /**
   * Subscribe to a Redis Stream. Returns an unsubscribe function.
   *
   * @param streamKey  Redis stream key (e.g. `stream:agent:session:123`)
   * @param startCursor  Stream ID to start reading after (`$` for new-only)
   * @param callback  Invoked for each entry with `(eventId, fields)`
   */
  subscribe(
    streamKey: string,
    startCursor: string,
    callback: (eventId: string, fields: string[]) => void,
  ): () => void {
    const subId = crypto.randomUUID();

    let entry = this.streams.get(streamKey);
    if (!entry) {
      entry = { cursor: startCursor, subscribers: new Map() };
      this.streams.set(streamKey, entry);
    }

    entry.subscribers.set(subId, { callback });
    this.ensureReadLoop();

    return () => {
      const entry = this.streams.get(streamKey);
      if (!entry) return;

      entry.subscribers.delete(subId);
      if (entry.subscribers.size === 0) {
        this.streams.delete(streamKey);
      }
    };
  }

  private ensureReadLoop() {
    if (this.running) return;
    this.running = true;
    this.readLoopPromise = this.readLoop();
  }

  private async readLoop() {
    try {
      while (this.running) {
        if (this.streams.size === 0) break;

        const keys: string[] = [];
        const cursors: string[] = [];

        for (const [key, entry] of this.streams) {
          keys.push(key);
          cursors.push(entry.cursor);
        }

        try {
          const result = (await this.redis.xread(
            "COUNT",
            this.BATCH_SIZE,
            "BLOCK",
            this.BLOCK_MS,
            "STREAMS",
            ...keys,
            ...cursors,
          )) as StreamReadResult | null;

          if (!result) continue;

          for (const [streamKey, entries] of result) {
            const entry = this.streams.get(streamKey);
            if (!entry) continue;

            for (const [eventId, fields] of entries) {
              entry.cursor = eventId;
              for (const sub of entry.subscribers.values()) {
                try {
                  sub.callback(eventId, fields);
                } catch (err) {
                  logger.error("[AgentSessionStreamReader] Subscriber callback error", {
                    streamKey,
                    eventId,
                    error: err,
                  });
                }
              }
            }
          }
        } catch (error) {
          if (this.running) {
            logger.error("[AgentSessionStreamReader] XREAD error", { error });
            await new Promise((r) => setTimeout(r, 500));
          }
        }
      }
    } finally {
      this.running = false;
      this.readLoopPromise = null;
    }
  }

  async shutdown() {
    this.running = false;
    if (this.readLoopPromise) {
      await this.readLoopPromise;
    }
  }
}
