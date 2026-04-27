import { logger } from "@fifth-door/logger";
import type { APIContainer } from "../container";
import type { ConversationHandler, StreamEvent } from "./ConversationHandler";
import { GeneralConversationHandler } from "./GeneralConversationHandler";

interface StreamMessageParams {
  conversationId: number;
  message: string;
}

export class StreamingService {
  private readonly handlers: ConversationHandler[];

  constructor() {
    this.handlers = [new GeneralConversationHandler()];
  }

  async *streamResponse(
    params: StreamMessageParams,
    context: APIContainer,
  ): AsyncGenerator<StreamEvent> {
    // Get conversation to determine its type
    const conversation = await context.conversationRepository.findById(params.conversationId);
    if (!conversation) {
      throw new Error(`Conversation ${params.conversationId} not found`);
    }

    // Get the conversation type, defaulting to 'rulebook' for backward compatibility
    const conversationType = (conversation as { type?: string }).type || "rulebook";

    // Find the appropriate handler
    const handler = this.handlers.find((h) => h.canHandle(conversationType));
    if (!handler) {
      logger.error(`No handler found for conversation type: ${conversationType}`);
      throw new Error(`No handler available for conversation type: ${conversationType}`);
    }

    logger.info(`Streaming conversation ${params.conversationId} with ${handler.constructor.name}`);
    yield* handler.handleMessage(params.conversationId, params.message, context);
  }
}
