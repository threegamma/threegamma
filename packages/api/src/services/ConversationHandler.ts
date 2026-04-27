import type { APIContainer } from "../container";

export type StreamEvent =
  | { type: "conversation_created"; conversationId: number; gameId: number }
  | { type: "user_message_stored"; messageId: number }
  | { type: "assistant_message_created"; messageId: number }
  | { type: "stream_chunk"; content: string; messageId: number | null }
  | { type: "rulebook_updated"; content: string }
  | { type: "rulebook_complete" }
  | { type: "metadata_updated"; metadata: unknown }
  | { type: "message_metadata_updated"; messageId: number; metadata: unknown }
  | {
      type: "complete";
      messageId: number | null;
      toolCalls?: Array<{ name: string; input: unknown }>;
    };

export interface ConversationHandler {
  /**
   * Check if this handler can handle the given conversation type
   */
  canHandle(conversationType: string): boolean;

  /**
   * Handle a message in a conversation and stream the response
   */
  handleMessage(
    conversationId: number,
    message: string,
    context: APIContainer,
  ): AsyncGenerator<StreamEvent>;
}
