import { createStreamingCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { APIContainer } from "../container";
import type { ConversationHandler, StreamEvent } from "./ConversationHandler";

/**
 * Handler for general conversations that are not specific to rulebook generation.
 * This can be used for support, feedback, or general chat.
 */
export class GeneralConversationHandler implements ConversationHandler {
  canHandle(conversationType: string): boolean {
    return ["general", "support", "feedback"].includes(conversationType);
  }

  async *handleMessage(
    conversationId: number,
    message: string,
    context: APIContainer,
  ): AsyncGenerator<StreamEvent> {
    // Store user message
    const userMessage = await context.messageRepository.create({
      conversationId,
      role: "user",
      content: message,
    });

    // Yield confirmation that user message was stored
    yield {
      type: "user_message_stored" as const,
      messageId: userMessage.id,
    };

    // Get conversation context
    const existingMessages = await context.messageRepository.getConversationContext(conversationId);
    const conversation = await context.conversationRepository.findById(conversationId);
    const conversationType = (conversation as { type?: string }).type || "general";

    // Prepare system prompt based on conversation type
    let systemPrompt = "";
    switch (conversationType) {
      case "support":
        systemPrompt =
          "You are a helpful support assistant for a game development platform. Help users with their questions about creating and managing games.";
        break;
      case "feedback":
        systemPrompt =
          "You are collecting feedback about the game development platform. Listen carefully to user feedback and ask clarifying questions when needed.";
        break;
      default:
        systemPrompt =
          "You are a helpful assistant. Answer questions and provide assistance as needed.";
    }

    const messages = [
      {
        role: "system" as const,
        content: systemPrompt,
      },
      ...existingMessages,
      {
        role: "user" as const,
        content: message,
      },
    ];

    // Stream from Anthropic
    logger.info(`Streaming general conversation ${conversationId} (type: ${conversationType})`);
    const stream = createStreamingCompletion({
      messages,
      model: MODELS.CLAUDE_4_5_SONNET,
      temperature: 0.7, // Slightly higher temperature for more natural conversation
    });

    let accumulatedContent = "";
    let assistantMessageId: number | null = null;

    // Stream chunks directly to frontend
    for await (const chunk of stream) {
      if (chunk.type === "text") {
        accumulatedContent += chunk.content || "";

        // Create assistant message on first text chunk
        if (!assistantMessageId && chunk.content) {
          const assistantMessage = await context.messageRepository.create({
            conversationId,
            role: "assistant",
            content: chunk.content || "",
          });
          assistantMessageId = assistantMessage.id;

          // Yield message creation
          yield {
            type: "assistant_message_created" as const,
            messageId: assistantMessageId,
          };
        }

        // Stream text chunk immediately
        yield {
          type: "stream_chunk" as const,
          content: chunk.content || "",
          messageId: assistantMessageId,
        };

        // Update database periodically (every 100 chars for persistence)
        if (assistantMessageId && accumulatedContent.length % 100 === 0) {
          await context.messageRepository.updateContent(assistantMessageId, accumulatedContent);
        }
      } else if (chunk.type === "end") {
        // Final update with complete content
        if (assistantMessageId) {
          await context.messageRepository.updateContent(assistantMessageId, accumulatedContent);
        }

        yield {
          type: "complete" as const,
          messageId: assistantMessageId,
        };
      }
    }
  }
}
