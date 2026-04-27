import { EventEmitter } from "node:events";
import { logger } from "@fifth-door/logger";
import type Redis from "ioredis";

interface ChannelHandler {
  id: string;
  callback: (message: string) => void;
}

export class SharedRedisSubscriber {
  private channelEmitters = new Map<string, EventEmitter>();
  private channelHandlers = new Map<string, Map<string, ChannelHandler>>();
  private activeChannels = new Set<string>();

  constructor(private subscriber: Redis) {
    this.initializeSubscriber();
  }

  private initializeSubscriber() {
    this.subscriber.on("error", (err) => {
      logger.error("SharedRedisSubscriber Error:", err);
    });

    this.subscriber.on("message", (channel, message) => {
      const emitter = this.channelEmitters.get(channel);
      if (emitter) {
        logger.debug(`📬 [Redis] Received message on ${channel}`);
        emitter.emit("message", message);
      } else {
        logger.warn(`⚠️ [Redis] No emitter for channel ${channel} - message dropped`);
      }
    });

    this.subscriber.on("connect", () => {
      logger.debug("SharedRedisSubscriber connected to Redis");
    });

    this.subscriber.on("close", () => {
      logger.warn("SharedRedisSubscriber connection closed");
    });
  }

  async subscribeToChannel(
    channel: string,
    handlerId: string,
    callback: (message: string) => void,
  ): Promise<() => Promise<void>> {
    if (!this.channelHandlers.has(channel)) {
      this.channelHandlers.set(channel, new Map());
    }

    if (!this.channelEmitters.has(channel)) {
      this.channelEmitters.set(channel, new EventEmitter());
    }

    const handlers = this.channelHandlers.get(channel)!;
    const emitter = this.channelEmitters.get(channel)!;

    const handler: ChannelHandler = {
      id: handlerId,
      callback,
    };

    handlers.set(handlerId, handler);

    emitter.on("message", callback);

    if (!this.activeChannels.has(channel)) {
      await this.subscriber.subscribe(channel);
      this.activeChannels.add(channel);
      logger.info(`SharedRedisSubscriber: Subscribed to channel ${channel}`);
    }

    const handlerCount = handlers.size;
    logger.debug(
      `SharedRedisSubscriber: Added handler ${handlerId} to ${channel} (${handlerCount} total handlers)`,
    );

    return async () => {
      await this.unsubscribeHandler(channel, handlerId);
    };
  }

  private async unsubscribeHandler(channel: string, handlerId: string) {
    const handlers = this.channelHandlers.get(channel);
    if (!handlers) return;

    const handler = handlers.get(handlerId);
    if (!handler) return;

    const emitter = this.channelEmitters.get(channel);
    if (emitter) {
      emitter.off("message", handler.callback);
    }

    handlers.delete(handlerId);
    logger.debug(`SharedRedisSubscriber: Removed handler ${handlerId} from ${channel}`);

    if (handlers.size === 0) {
      await this.subscriber.unsubscribe(channel);
      this.activeChannels.delete(channel);
      this.channelEmitters.delete(channel);
      this.channelHandlers.delete(channel);
      logger.info(`SharedRedisSubscriber: Unsubscribed from channel ${channel} (no more handlers)`);
    }
  }

  getConnectionStats() {
    return {
      activeChannels: this.activeChannels.size,
      totalHandlers: Array.from(this.channelHandlers.values()).reduce(
        (total, handlers) => total + handlers.size,
        0,
      ),
      channelDetails: Array.from(this.channelHandlers.entries()).map(([channel, handlers]) => ({
        channel,
        handlerCount: handlers.size,
      })),
    };
  }

  async cleanup() {
    await this.subscriber.quit();
    this.channelEmitters.clear();
    this.channelHandlers.clear();
    this.activeChannels.clear();
    logger.debug("SharedRedisSubscriber: Cleanup completed");
  }
}
