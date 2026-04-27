import { logger } from "@fifth-door/logger";
import {
  type ChannelSpec,
  channelSpecToRedisChannel,
  UNIFIED_SSE_INPUT_SCHEMA,
  type UnifiedSSEEvent,
} from "@fifth-door/schemas";
import { type ChannelEvent, channelToAgentSessionStreamKey } from "@fifth-door/simulation";
import { ORPCError } from "@orpc/server";
import { type AuthenticatedContext, protectedRouter } from "../context";
import { getAuthorizedLoomSession } from "../middleware/ownership";

export interface ChannelValidationContext {
  cradle: AuthenticatedContext["cradle"];
  userId: string;
  isAdmin: boolean;
}

type RedisStreamRangeResult = [string, string[]][];

export async function resolveInitialStreamEventId(
  redis: AuthenticatedContext["cradle"]["redis"],
  streamKey: string,
  resumeEventId?: string,
): Promise<string> {
  if (resumeEventId) {
    return resumeEventId;
  }

  try {
    const latestEntries = (await redis.xrevrange(
      streamKey,
      "+",
      "-",
      "COUNT",
      1,
    )) as RedisStreamRangeResult;
    return latestEntries[0]?.[0] ?? "0-0";
  } catch (error) {
    logger.error(`[SSE] Failed to resolve initial stream cursor`, { streamKey, error });
    return "$";
  }
}

function parseStreamEvent(
  channel: string,
  eventId: string,
  fields: string[],
): UnifiedSSEEvent | null {
  let payload: string | null = null;

  for (let i = 0; i < fields.length; i += 2) {
    if (fields[i] === "payload") {
      payload = fields[i + 1] ?? null;
      break;
    }
  }

  if (!payload) {
    logger.warn(`[SSE] Missing payload field for stream event`, { channel, eventId });
    return null;
  }

  try {
    const event = JSON.parse(payload) as ChannelEvent;
    return {
      ...event,
      channel,
      eventId,
    };
  } catch (error) {
    logger.error(`[SSE] Failed to parse stream payload`, { channel, eventId, error });
    return null;
  }
}

// Validate user has access to a channel (exported for testing)
export async function validateChannelAccess(
  spec: ChannelSpec,
  ctx: ChannelValidationContext,
): Promise<void> {
  const { cradle, userId, isAdmin } = ctx;

  switch (spec.type) {
    case "match-player": {
      if (!spec.playerSlot) {
        throw new ORPCError("BAD_REQUEST", {
          message: "playerSlot required for match-player channel",
        });
      }
      const matchForPlayer = await cradle.matchRepository.findByIdWithLobby(spec.id);
      if (!matchForPlayer?.lobby) {
        throw new ORPCError("NOT_FOUND", { message: "Match not found" });
      }
      const player = matchForPlayer.lobby.players.find((p) => p.playerSlot === spec.playerSlot);
      if (!player) {
        throw new ORPCError("FORBIDDEN", {
          message: "You do not have access to this player channel",
        });
      }
      if (player.userId) {
        if (player.userId !== userId) {
          throw new ORPCError("FORBIDDEN", {
            message: "You do not have access to this player channel",
          });
        }
      } else {
        const userHasPlayerInLobby = matchForPlayer.lobby.players.some((p) => p.userId === userId);
        const isExampleMatch = matchForPlayer.lobby.players.every((p) => !p.userId);
        if (!userHasPlayerInLobby && !isExampleMatch) {
          throw new ORPCError("FORBIDDEN", {
            message: "You do not have access to this player channel",
          });
        }
      }
      break;
    }

    case "match": {
      // Verify user is a member of the match's lobby
      const match = await cradle.matchRepository.findByIdWithLobby(spec.id);
      if (!match?.lobby) {
        throw new ORPCError("NOT_FOUND", { message: "Match not found" });
      }
      const isMember = match.lobby.players.some((p) => p.userId === userId);
      const isExampleMatch = match.lobby.players.every((p) => !p.userId);
      if (!isMember && !isExampleMatch) {
        throw new ORPCError("FORBIDDEN", { message: "You are not a member of this match" });
      }
      break;
    }

    case "lobby": {
      // Verify user is a member of the lobby
      const lobby = await cradle.lobbyRepository.findByIdWithPlayers(spec.id);
      if (!lobby) {
        throw new ORPCError("NOT_FOUND", { message: "Lobby not found" });
      }
      const isMember = lobby.players.some((p) => p.userId === userId);
      const isExampleLobby = lobby.players.every((p) => !p.userId);
      if (!isMember && !isExampleLobby) {
        throw new ORPCError("FORBIDDEN", { message: "You are not a member of this lobby" });
      }
      break;
    }

    case "game": {
      // Verify user owns the game (for builder tools)
      const game = await cradle.gameRepository.findById(spec.id);
      if (!game) {
        throw new ORPCError("NOT_FOUND", { message: "Game not found" });
      }
      if (game.ownerUserId !== userId) {
        throw new ORPCError("FORBIDDEN", { message: "You do not have access to this game" });
      }
      break;
    }

    case "agent-session": {
      await getAuthorizedLoomSession({
        cradle,
        sessionId: spec.id,
        user: {
          id: userId,
          admin: isAdmin,
        },
      });
      break;
    }
  }
}

export const eventsRouter = protectedRouter.router({
  // Unified SSE subscription endpoint
  subscribe: protectedRouter.input(UNIFIED_SSE_INPUT_SCHEMA).handler(async function* ({
    input,
    context,
    signal,
  }) {
    const { channels, resumeFrom = {} } = input;

    if (channels.length === 0) {
      throw new ORPCError("BAD_REQUEST", { message: "At least one channel is required" });
    }

    // Validate access to all channels - skip invalid ones instead of failing entirely
    const validationCtx: ChannelValidationContext = {
      cradle: context.cradle,
      userId: context.user.id,
      isAdmin: context.user.admin === true,
    };

    const validChannels: typeof channels = [];
    for (const spec of channels) {
      try {
        await validateChannelAccess(spec, validationCtx);
        validChannels.push(spec);
      } catch (error) {
        // Log but don't fail - stale channels from old tabs shouldn't break new subscriptions
        logger.warn(`[SSE] Skipping invalid channel`, {
          spec,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }

    // Use only valid channels going forward
    const channelsToSubscribe = validChannels;

    if (channelsToSubscribe.length === 0 && channels.length > 0) {
      logger.warn(
        `[SSE] All ${channels.length} requested channels were invalid for user ${context.user.id}`,
      );
    }

    // Build Redis channel subscriptions from validated channels only
    const redisChannels = new Map<string, ChannelSpec>();
    for (const spec of channelsToSubscribe) {
      // For match-player, we need to subscribe to both the general and player-specific channels
      if (spec.type === "match-player") {
        const generalChannel = `match:${spec.id}`;
        const playerChannel = channelSpecToRedisChannel(spec);
        redisChannels.set(generalChannel, { type: "match", id: spec.id });
        redisChannels.set(playerChannel, spec);
      } else {
        const redisChannel = channelSpecToRedisChannel(spec);
        redisChannels.set(redisChannel, spec);
      }
    }

    // Event queue for yielding
    const eventQueue: UnifiedSSEEvent[] = [];
    const unsubscribers: Array<() => void | Promise<void>> = [];

    try {
      // Subscribe to all channels (pub/sub for non-agent channels, Redis Streams for agent-session)
      for (const [redisChannel] of redisChannels) {
        const streamKey = channelToAgentSessionStreamKey(redisChannel);
        if (streamKey) {
          const startCursor = await resolveInitialStreamEventId(
            context.cradle.redis,
            streamKey,
            resumeFrom[redisChannel],
          );
          const unsubscribe = context.cradle.agentSessionStreamReader.subscribe(
            streamKey,
            startCursor,
            (eventId: string, fields: string[]) => {
              const parsedEvent = parseStreamEvent(redisChannel, eventId, fields);
              if (parsedEvent) {
                eventQueue.push(parsedEvent);
              }
            },
          );
          unsubscribers.push(unsubscribe);
          continue;
        }

        const unsubscribe = await context.cradle.matchEventBroadcaster.subscribe(
          redisChannel,
          (event: ChannelEvent) => {
            eventQueue.push({
              ...event,
              channel: redisChannel,
            });
          },
        );
        unsubscribers.push(async () => {
          await unsubscribe();
        });
      }

      logger.info(`[SSE] User ${context.user.id} subscribed to ${redisChannels.size} channels`);

      // Send initial connection event
      yield {
        type: "connection",
        data: {
          status: "connected",
          channels: Array.from(redisChannels.keys()),
        },
        channel: "system",
        timestamp: new Date().toISOString(),
      };

      // Keep the generator alive and yield events as they come.
      // Send heartbeats every ~30s to prevent reverse proxy idle timeouts.
      const HEARTBEAT_INTERVAL = 300; // 300 * 100ms = 30s
      let ticksSinceLastYield = 0;

      while (!signal?.aborted) {
        if (eventQueue.length > 0) {
          const event = eventQueue.shift();
          yield event;
          ticksSinceLastYield = 0;
        } else {
          await new Promise((resolve) => setTimeout(resolve, 100));
          ticksSinceLastYield++;
          if (ticksSinceLastYield >= HEARTBEAT_INTERVAL) {
            yield {
              type: "heartbeat",
              channel: "system",
              timestamp: new Date().toISOString(),
            };
            ticksSinceLastYield = 0;
          }
        }
      }
    } catch (error) {
      logger.error(`[SSE] Error in unified subscription for user ${context.user.id}:`, error);
      throw error;
    } finally {
      // Cleanup all subscriptions
      await Promise.allSettled(unsubscribers.map((unsubscribe) => unsubscribe()));
      logger.info(`[SSE] User ${context.user.id} disconnected from unified subscription`);
    }
  }),
});
