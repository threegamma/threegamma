import { z } from "zod";
import { protectedRouter } from "../context";

const CHAT_MESSAGE_SCHEMA = z.object({
  id: z.number(),
  matchId: z.number(),
  userId: z.string().nullable(),
  playerId: z.number().nullable(),
  message: z.string(),
  messageType: z.enum(["user", "system", "llm_response"]).default("user"),
  parentMessageId: z.number().nullable(),
  metadata: z.unknown().nullable().default({}),
  createdAt: z.date(),
  updatedAt: z.date(),
  // User information when available
  user: z
    .object({
      id: z.string(),
      name: z.string().nullable(),
      email: z.string(),
    })
    .nullable(),
});

const GET_CHAT_MESSAGES_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  limit: z.number().optional().default(100),
  offset: z.number().optional().default(0),
});

const SEND_CHAT_MESSAGE_INPUT_SCHEMA = z.object({
  matchId: z.number(),
  playerId: z.number(),
  message: z.string().min(1),
});

const DELETE_CHAT_MESSAGE_INPUT_SCHEMA = z.object({
  messageId: z.number(),
});

const CHAT_UPDATES_INPUT_SCHEMA = z.object({
  matchId: z.number(),
});

export const router = protectedRouter.router({
  chat: protectedRouter.router({
    // Get chat messages for a match
    getMessages: protectedRouter
      .input(GET_CHAT_MESSAGES_INPUT_SCHEMA)
      .output(z.array(CHAT_MESSAGE_SCHEMA))
      .handler(async ({ input, context }) => {
        const { matchId, limit, offset } = input;

        // Verify user is in the match
        const match = await context.cradle.matchRepository.findByIdWithLobby(matchId);
        if (!match) {
          throw new Error("Match not found");
        }

        const userIsMember = match.lobby?.players.some(
          (player) => player.userId === context.user.id,
        );

        if (!userIsMember) {
          throw new Error("You are not a member of this match");
        }

        return await context.cradle.chatRepository.findByMatchId(matchId, limit, offset);
      }),

    // Send a chat message
    sendMessage: protectedRouter
      .input(SEND_CHAT_MESSAGE_INPUT_SCHEMA)
      .output(CHAT_MESSAGE_SCHEMA)
      .handler(async ({ input, context }) => {
        const { matchId, playerId, message } = input;

        // Verify user is in the match and is the correct player
        const match = await context.cradle.matchRepository.findByIdWithLobby(matchId);
        if (!match) {
          throw new Error("Match not found");
        }

        const userPlayer = match.lobby?.players.find(
          (player) => player.userId === context.user.id && player.playerSlot === playerId,
        );

        if (!userPlayer) {
          throw new Error("You are not authorized to send messages as this player");
        }

        // Save chat message
        const chatMessage = await context.cradle.chatRepository.create({
          matchId,
          userId: context.user.id,
          playerId,
          message: message.trim(),
        });

        // Broadcast chat message event
        await context.cradle.matchEventBroadcaster.broadcastMatchEvent(matchId, {
          type: "chat_message",
          data: chatMessage,
        });

        return {
          ...chatMessage,
          user: {
            id: context.user.id,
            name: context.user.name,
            email: context.user.email,
          },
        };
      }),

    // Delete a chat message
    deleteMessage: protectedRouter
      .input(DELETE_CHAT_MESSAGE_INPUT_SCHEMA)
      .output(z.object({ success: z.boolean() }))
      .handler(async ({ input, context }) => {
        const { messageId } = input;

        const success = await context.cradle.chatRepository.deleteById(messageId, context.user.id);
        return { success };
      }),

    // Server-Sent Events for real-time chat updates
    chatUpdates: protectedRouter.input(CHAT_UPDATES_INPUT_SCHEMA).handler(async function* ({
      input,
      context,
      signal,
    }) {
      const { matchId } = input;

      // Create a promise-based event queue for the generator
      const eventQueue: Array<unknown> = [];
      let unsubscribe: (() => void) | null = null;

      // Subscribe to Redis events for this match
      try {
        unsubscribe = await context.cradle.matchEventBroadcaster.subscribeToMatch(
          matchId,
          (event: unknown) => {
            // Only forward chat-related events
            if (typeof event === "object" && event !== null && "type" in event) {
              const typedEvent = event as { type: string };
              if (
                typedEvent.type === "chat_message" ||
                typedEvent.type === "chat_message_deleted"
              ) {
                eventQueue.push(event);
              }
            }
          },
        );

        // Send initial connection event
        const initialEvent = {
          type: "chat_connection",
          data: { status: "connected" },
          matchId,
          timestamp: new Date().toISOString(),
        };
        yield initialEvent;

        // Keep the generator alive and yield events as they come
        while (!signal?.aborted) {
          if (eventQueue.length > 0) {
            const event = eventQueue.shift();
            yield event;
          } else {
            // Wait a bit before checking again to avoid busy waiting
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        }
      } finally {
        if (unsubscribe) {
          unsubscribe();
        }
      }
    }),
  }),
});
