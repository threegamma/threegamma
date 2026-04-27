import type { SharedContainerServices } from "@fifth-door/container";
import { createConversationPublicId } from "@fifth-door/db";
import { logger } from "@fifth-door/logger";
import {
  type ConversationMetadata,
  type GameManifestDb,
  GET_CONVERSATION_RESPONSE_SCHEMA,
  START_CONVERSATION_RESPONSE_SCHEMA,
  START_REMIX_INPUT_SCHEMA,
} from "@fifth-door/schemas";
import { captureEvent, Platform } from "@fifth-door/utils";
import { z } from "zod";
import { protectedRouter } from "../context";

// Original rulebook conversation schemas
const START_CONVERSATION_INPUT_SCHEMA = z.object({
  initialMessage: z.string().min(1),
});

const SEND_MESSAGE_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
  message: z.string(),
});

const GET_CONVERSATION_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
});

const GET_CONVERSATION_BY_GAME_ID_INPUT_SCHEMA = z.object({
  gameId: z.number(),
});

const START_WITH_RULEBOOK_INPUT_SCHEMA = z.object({
  rulebookContent: z.string().min(1),
});

// Builder-chat specific schemas
const MESSAGE_SCHEMA = z.object({
  id: z.number(),
  conversationId: z.number(),
  userId: z.string().nullable(),
  content: z.string(),
  role: z.string(),
  messageType: z.enum(["user", "system", "llm_response"]).nullable(),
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

const GET_MESSAGES_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
  limit: z.number().optional().default(100),
  offset: z.number().optional().default(0),
});

const GET_MESSAGES_BY_GAME_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  conversationType: z.enum(["builder", "rulebook", "general", "support", "feedback"]),
  limit: z.number().optional().default(100),
  offset: z.number().optional().default(0),
});

const SEND_BUILDER_MESSAGE_INPUT_SCHEMA = z.object({
  conversationId: z.number(),
  content: z.string().min(1),
});

const DELETE_MESSAGE_INPUT_SCHEMA = z.object({
  messageId: z.number(),
});

const CONVERSATION_UPDATES_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  conversationType: z.enum(["builder", "rulebook", "general", "support", "feedback"]),
});

interface CreateGameAndConversationParams {
  userId: string;
  title?: string;
  rulebookContent?: string;
  metadata?: Record<string, unknown>;
  remixedFromGameId?: number;
  manifest?: GameManifestDb;
  conversationType?: "builder" | "rulebook";
  gameRepository: SharedContainerServices["gameRepository"];
  conversationRepository: SharedContainerServices["conversationRepository"];
}

async function createGameAndConversation(params: CreateGameAndConversationParams) {
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const slug = `new-game-${randomSuffix}`;

  const game = await params.gameRepository.create({
    slug: slug,
    title: params.title ?? "New Game",
    rulebook: params.rulebookContent || "",
    manifest: params.manifest ?? { minPlayers: 2, maxPlayers: 4, name: "New Game" },
    ownerUserId: params.userId,
    remixedFromGameId: params.remixedFromGameId || null,
  });

  const conversation = await params.conversationRepository.create({
    gameId: game.id,
    content: params.rulebookContent,
    type: params.conversationType ?? "rulebook",
    metadata: { userId: params.userId, ...(params.metadata || {}) },
  });

  return { game, conversation };
}

export const conversationsRouter = protectedRouter.router({
  startWithoutRulebook: protectedRouter
    .input(START_CONVERSATION_INPUT_SCHEMA)
    .handler(async function* ({ input, context }) {
      // Create a new game and conversation
      const { game, conversation } = await createGameAndConversation({
        userId: context.user.id,
        gameRepository: context.cradle.gameRepository,
        conversationRepository: context.cradle.conversationRepository,
      });

      // Yield conversation created event
      logger.info("🎯 Yielding conversation_created event");
      yield {
        type: "conversation_created" as const,
        conversationId: conversation.id,
        gameId: game.id,
      };

      logger.info("🚀 Starting stream response for initial message");
      // Stream the AI response for the initial message using the streaming service
      yield* context.cradle.streamingService.streamResponse(
        {
          conversationId: conversation.id,
          message: input.initialMessage,
        },
        context.cradle,
      );
      logger.info("✅ Stream response complete");
    }),

  startWithRulebook: protectedRouter
    .input(START_WITH_RULEBOOK_INPUT_SCHEMA)
    .output(START_CONVERSATION_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      logger.info(
        "📚 startWithRulebook called with rulebook length:",
        input.rulebookContent.length,
      );

      // Create a new game and conversation with the provided rulebook
      const { conversation } = await createGameAndConversation({
        userId: context.user.id,
        rulebookContent: input.rulebookContent,
        gameRepository: context.cradle.gameRepository,
        conversationRepository: context.cradle.conversationRepository,
      });

      logger.info(`✅ Created conversation: ${conversation.id}`);

      return {
        conversationId: conversation.id,
        messageId: 0, // Return a dummy ID since we didn't store the message
      };
    }),

  // Start a Loom builder session for remixing an existing game
  startRemix: protectedRouter
    .input(START_REMIX_INPUT_SCHEMA)
    .output(START_CONVERSATION_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const startTime = Date.now();

      const baseGame = await context.cradle.gameRepository.findById(input.gameId);
      if (!baseGame) {
        throw new Error(`Game ${input.gameId} not found`);
      }

      logger.info(`Starting remix for game: ${baseGame.title}`);

      const baseGameVersion = await context.cradle.gameVersionRepository.findLatestActiveByGameId(
        baseGame.id,
      );

      // Build remix title from theme + base game title
      const remixTitle = input.theme
        ? `${input.theme} ${baseGame.title}`
        : `${baseGame.title} Remix`;

      // Create game and builder conversation with Loom metadata
      const { game, conversation } = await createGameAndConversation({
        userId: context.user.id,
        title: remixTitle,
        rulebookContent: baseGame.rulebook,
        remixedFromGameId: baseGame.id,
        manifest: baseGame.manifest,
        conversationType: "builder",
        metadata: {
          entryPoint: "remix",
          baseRulebookId: baseGame.id,
          baseRulebookName: baseGame.title,
          theme: input.theme,
          ruleChanges: input.ruleChanges,
          ...(input.modelKey ? { modelKey: input.modelKey } : {}),
          ...(input.effort ? { effort: input.effort } : {}),
        },
        gameRepository: context.cradle.gameRepository,
        conversationRepository: context.cradle.conversationRepository,
      });

      logger.info(`Created remix game: ${game.id} (${game.slug})`);

      // Always create a version for the new game, copying files from base if available
      const newVersion = await context.cradle.gameVersionRepository.createNextVersion(game.id, {
        files: (baseGameVersion?.files as Record<string, string> | null) ?? null,
        engine: "loom",
        rulebook: baseGameVersion?.rulebook ?? baseGame.rulebook ?? null,
        sdkVersion: baseGameVersion?.sdkVersion ?? null,
      });

      if (!newVersion) {
        throw new Error("Failed to create game version for remix");
      }

      logger.info(
        `Created remix game version: ${newVersion.id} (copied files: ${!!baseGameVersion?.files})`,
      );

      if (baseGameVersion?.files) {
        await context.cradle.gameRepository.transitionToBuilt(game.id);
        logger.info(`Transitioned remix game to built status`);
      }

      const totalDurationMs = Date.now() - startTime;
      captureEvent({
        distinctId: context.user.id,
        event: "game_remix_created",
        platform: Platform.WEB,
        properties: {
          gameId: game.id,
          remixedFromGameId: baseGame.id,
          durationMs: totalDurationMs,
          hasFiles: !!baseGameVersion?.files,
        },
      });

      return {
        conversationId: conversation.id,
        sessionPublicId: conversation.publicId,
        messageId: 0,
        modelKey: input.modelKey,
        effort: input.effort,
        disableThinking: false,
      };
    }),

  // Start conversation with existing rulebook (for refinement)
  startWithExisting: protectedRouter
    .input(
      z.object({
        rulebookContent: z.string().min(1),
      }),
    )
    .output(START_CONVERSATION_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      logger.info(`📄 Starting conversation with existing rulebook`);

      // Create conversation with existing rulebook metadata
      const { conversation } = await createGameAndConversation({
        userId: context.user.id,
        rulebookContent: input.rulebookContent,
        metadata: {
          entryPoint: "existing",
        },
        gameRepository: context.cradle.gameRepository,
        conversationRepository: context.cradle.conversationRepository,
      });

      logger.info(`✅ Created existing rulebook conversation: ${conversation.id}`);

      return {
        conversationId: conversation.id,
        messageId: 0,
      };
    }),

  // Start conversation for creating new rulebook from scratch
  startNew: protectedRouter
    .output(START_CONVERSATION_RESPONSE_SCHEMA)
    .handler(async ({ context }) => {
      logger.info(`✨ Starting new rulebook conversation from scratch`);

      // Create game and conversation manually to set explicit empty content
      const randomSuffix = Math.random().toString(36).substring(2, 8);
      const slug = `new-game-${randomSuffix}`;

      const game = await context.cradle.gameRepository.create({
        slug: slug,
        title: "New Game",
        rulebook: "",
        manifest: { minPlayers: 2, maxPlayers: 4, name: "New Game" },
        ownerUserId: context.user.id,
      });

      // Create conversation with explicit null content to avoid placeholder text
      const insertResult = await context.cradle.database
        .insertInto("conversations")
        .values({
          gameId: game.id,
          content: null, // Null to keep it truly empty
          publicId: createConversationPublicId(),
          status: "active",
          type: "rulebook",
          metadata: {
            entryPoint: "new",
          },
        })
        .returning(["id"])
        .executeTakeFirstOrThrow();

      logger.info(`✅ Created new rulebook conversation: ${insertResult.id}`);

      return {
        conversationId: insertResult.id,
        messageId: 0,
      };
    }),

  // Streaming version that uses the StreamingService
  streamMessage: protectedRouter.input(SEND_MESSAGE_INPUT_SCHEMA).handler(async function* ({
    input,
    context,
  }) {
    yield* context.cradle.streamingService.streamResponse(
      {
        conversationId: input.conversationId,
        message: input.message,
      },
      context.cradle,
    );
  }),

  get: protectedRouter
    .input(GET_CONVERSATION_INPUT_SCHEMA)
    .output(GET_CONVERSATION_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const conversation = await context.cradle.conversationRepository.findById(
        input.conversationId,
      );

      if (!conversation) {
        throw new Error("Conversation not found");
      }

      const messages = await context.cradle.messageRepository.findByConversationId(
        input.conversationId,
      );

      return {
        id: conversation.id,
        gameId: conversation.gameId,
        rulebookContent: conversation.content,
        status: conversation.status,
        metadata: conversation.metadata as ConversationMetadata | null | undefined,
        messages,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      };
    }),

  getByGameId: protectedRouter
    .input(GET_CONVERSATION_BY_GAME_ID_INPUT_SCHEMA)
    .output(GET_CONVERSATION_RESPONSE_SCHEMA.nullable())
    .handler(async ({ input, context }) => {
      const conversation = await context.cradle.conversationRepository.findByGameId(input.gameId);

      if (!conversation) {
        return null;
      }

      const messages = await context.cradle.messageRepository.findByConversationId(conversation.id);

      return {
        id: conversation.id,
        gameId: conversation.gameId,
        rulebookContent: conversation.content, // Map content to rulebookContent for backward compatibility
        status: conversation.status,
        metadata: conversation.metadata as ConversationMetadata | null | undefined,
        messages,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      };
    }),

  // Get messages for a conversation
  getMessages: protectedRouter
    .input(GET_MESSAGES_INPUT_SCHEMA)
    .output(z.array(MESSAGE_SCHEMA))
    .handler(async ({ input, context }) => {
      const { conversationId, limit, offset } = input;

      return await context.cradle.messageRepository.findByConversationIdWithUser(
        conversationId,
        limit,
        offset,
      );
    }),

  // Get messages for a game's conversation by type
  getMessagesByGame: protectedRouter
    .input(GET_MESSAGES_BY_GAME_INPUT_SCHEMA)
    .output(z.array(MESSAGE_SCHEMA))
    .handler(async ({ input, context }) => {
      const { gameId, conversationType, limit, offset } = input;

      // Verify game exists
      const game = await context.cradle.gameRepository.findById(gameId);
      if (!game) {
        throw new Error("Game not found");
      }

      // TODO: Add authorization check - for now, allow all authenticated users

      // Find or create conversation based on type
      let conversation: Awaited<
        ReturnType<typeof context.cradle.conversationRepository.findOrCreateBuilderConversation>
      >;
      if (conversationType === "builder") {
        conversation =
          await context.cradle.conversationRepository.findOrCreateBuilderConversation(gameId);
      } else {
        // Find or create other conversation types as needed
        const existing = await context.cradle.conversationRepository.findByGameIdAndType(
          gameId,
          conversationType,
        );
        if (existing) {
          conversation = existing;
        } else {
          conversation = await context.cradle.conversationRepository.create({
            gameId,
            type: conversationType,
            status: "active",
          });
        }
      }

      // Get messages for this conversation
      return await context.cradle.messageRepository.findByConversationIdWithUser(
        conversation.id,
        limit,
        offset,
      );
    }),

  // Send a builder message (for game modification assistant)
  sendBuilderMessage: protectedRouter
    .input(SEND_BUILDER_MESSAGE_INPUT_SCHEMA)
    .output(MESSAGE_SCHEMA)
    .handler(async ({ input, context }) => {
      const { conversationId, content } = input;

      // Verify conversation exists
      const conversation = await context.cradle.conversationRepository.findById(conversationId);
      if (!conversation) {
        throw new Error("Conversation not found");
      }

      // TODO: Add authorization check

      // Create message
      const message = await context.cradle.messageRepository.createBuilderMessage({
        conversationId,
        userId: context.user.id,
        content: content.trim(),
      });

      // Broadcast message event if conversation has a game
      if (conversation.gameId) {
        await context.cradle.matchEventBroadcaster.broadcastGameEvent(conversation.gameId, {
          type: "conversation_message",
          data: message,
        });
      }

      return {
        ...message,
        user: {
          id: context.user.id,
          name: context.user.name,
          email: context.user.email,
        },
      };
    }),

  // Delete a message
  deleteMessage: protectedRouter
    .input(DELETE_MESSAGE_INPUT_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const { messageId } = input;

      const success = await context.cradle.messageRepository.deleteById(messageId, context.user.id);
      return { success };
    }),

  // Server-Sent Events for real-time conversation updates (builder-chat only)
  conversationUpdates: protectedRouter
    .input(CONVERSATION_UPDATES_INPUT_SCHEMA)
    .handler(async function* ({ input, context, signal }) {
      const { gameId, conversationType } = input;

      // Create a promise-based event queue for the generator
      const eventQueue: Array<unknown> = [];
      let unsubscribe: (() => void) | null = null;

      // Subscribe to Redis events for this game
      try {
        unsubscribe = await context.cradle.matchEventBroadcaster.subscribeToGame(
          gameId,
          (event: unknown) => {
            // Forward conversation-related events
            if (typeof event === "object" && event !== null && "type" in event) {
              const typedEvent = event as { type: string };
              if (
                typedEvent.type === "conversation_message" ||
                typedEvent.type === "builder_chat_message" || // Keep for backward compatibility
                typedEvent.type === "builder_chat_message_deleted"
              ) {
                eventQueue.push(event);
              }
            }
          },
        );

        // Send initial connection event
        const initialEvent = {
          type: "conversation_connection",
          data: { status: "connected", conversationType },
          gameId,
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
});
