import type { GetConversationResponse, MessageMetadata } from "@fifth-door/schemas";
import { useCallback, useState } from "react";
import { orpcClient } from "@/lib/api";
import type { ConversationMessage } from "./useConversationMessages";

interface UseConversationStreamingProps {
  conversationId?: number;
  conversation: GetConversationResponse | null;
  setMessages: React.Dispatch<React.SetStateAction<ConversationMessage[]>>;
  setConversation: React.Dispatch<React.SetStateAction<GetConversationResponse | null>>;
  setLatestAssistantOptions: React.Dispatch<React.SetStateAction<string[]>>;
  onContentUpdated?: (contentKey: string, previousContent: string, newContent: string) => void;
  onConversationCreated?: (conversationId: number) => void;
}

interface UseConversationStreamingReturn {
  sendMessage: (message: string) => Promise<void>;
  isWaitingForResponse: boolean;
}

/**
 * Hook to handle streaming message processing for conversations
 */
export function useConversationStreaming({
  conversationId,
  conversation,
  setMessages,
  setConversation,
  setLatestAssistantOptions,
  onContentUpdated,
  onConversationCreated,
}: UseConversationStreamingProps): UseConversationStreamingReturn {
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);

  /**
   * Process streaming events for all conversation types
   */
  const processStreamEvents = useCallback(
    async (
      stream: AsyncGenerator<unknown>,
      optimisticMessageId?: string,
      createdConversationIdRef?: { current: number | null },
    ) => {
      let assistantMessageId: number | null = null;
      let accumulatedContent = "";

      for await (const event of stream) {
        const typedEvent = event as {
          type: string;
          conversationId?: number;
          gameId?: number;
          messageId?: number;
          content?: string;
          metadata?: Record<string, unknown> | null;
        };

        if (typedEvent.type === "conversation_created") {
          // Capture the conversationId for navigation after stream completes
          if (createdConversationIdRef) {
            createdConversationIdRef.current = typedEvent.conversationId!;
          }

          // Initialize conversation state with dynamic fields from event
          setConversation({
            id: typedEvent.conversationId!,
            gameId: typedEvent.gameId ?? null,
            rulebookContent: null,
            status: "active",
            messages: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        } else if (typedEvent.type === "user_message_stored") {
          // Replace optimistic message with real one
          if (optimisticMessageId) {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === optimisticMessageId ? { ...msg, id: typedEvent.messageId! } : msg,
              ),
            );
          }
        } else if (typedEvent.type === "assistant_message_created") {
          assistantMessageId = typedEvent.messageId!;
          accumulatedContent = "";
          // Add empty assistant message that will be filled by chunks (only if not already present)
          setMessages((prev) => {
            // Check if message already exists
            const exists = prev.some((msg) => msg.id === assistantMessageId);
            if (exists) {
              console.warn(
                `⚠️ [Frontend] Message ${assistantMessageId} already exists, skipping duplicate`,
              );
              return prev;
            }
            return [
              ...prev,
              {
                id: assistantMessageId!,
                role: "assistant",
                content: "",
                metadata: null,
                createdAt: new Date().toISOString(),
              },
            ];
          });
        } else if (typedEvent.type === "stream_chunk") {
          const chunk = typedEvent.content || "";
          accumulatedContent += chunk;

          // Update assistant message with accumulated content
          if (assistantMessageId !== null) {
            setMessages((prev) => {
              const messageToUpdate = prev.find((msg) => msg.id === assistantMessageId);
              if (!messageToUpdate) {
                console.warn(
                  `⚠️ [Frontend] Message ${assistantMessageId} not found to update, might be from new iteration`,
                );
                return prev;
              }
              return prev.map((msg) =>
                msg.id === assistantMessageId ? { ...msg, content: accumulatedContent } : msg,
              );
            });
          } else {
            console.warn(`⚠️ [Frontend] Received chunk but assistantMessageId is null`);
          }
        } else if (typedEvent.type === "message_metadata_updated") {
          // Update message metadata with options
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === typedEvent.messageId
                ? { ...msg, metadata: typedEvent.metadata as Record<string, unknown> | null }
                : msg,
            ),
          );

          // Update latest assistant options if this is the latest assistant message
          const metadata = typedEvent.metadata as MessageMetadata | null;
          if (metadata?.options && metadata.options.length > 0) {
            setLatestAssistantOptions(metadata.options);
          }
        } else if (typedEvent.type.endsWith("_updated")) {
          // Generic content update handler (e.g., "rulebook_updated", "document_updated")
          const contentKey = typedEvent.type.replace("_updated", "");
          const fieldName = `${contentKey}Content`;
          const previousContent = (conversation as Record<string, unknown>)?.[fieldName] as
            | string
            | undefined;
          const hasChanges = previousContent !== typedEvent.content;

          setConversation((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              [fieldName]: typedEvent.content!,
            } as GetConversationResponse;
          });

          // Notify parent component of content update
          if (hasChanges && onContentUpdated && previousContent !== undefined) {
            onContentUpdated(contentKey, previousContent, typedEvent.content!);
          }
        } else if (typedEvent.type === "rulebook_complete") {
          // Mark the conversation as complete (ready for game generation)
          setConversation((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              status: "complete",
            } as GetConversationResponse;
          });
        } else if (typedEvent.type === "complete") {
          setIsWaitingForResponse(false);

          // Notify parent of conversation creation after stream completes
          if (createdConversationIdRef?.current && onConversationCreated) {
            onConversationCreated(createdConversationIdRef.current);
          }
        }
      }
    },
    [
      conversation,
      setConversation,
      setMessages,
      setLatestAssistantOptions,
      onContentUpdated,
      onConversationCreated,
    ],
  );

  /**
   * Send a message in the conversation
   */
  const sendMessage = useCallback(
    async (message: string) => {
      if (!message.trim() || isWaitingForResponse) return;

      // Optimistically add user message to UI immediately
      const optimisticMessage: ConversationMessage = {
        id: `temp-${Date.now()}`,
        role: "user",
        content: message,
        metadata: null,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticMessage]);
      setLatestAssistantOptions([]);
      setIsWaitingForResponse(true);

      try {
        if (conversationId) {
          // Use streaming endpoint for existing conversation
          const stream = await orpcClient.conversations.streamMessage({
            conversationId,
            message,
          });

          await processStreamEvents(stream, optimisticMessage.id as string);
        } else {
          // For initial conversation, use the streaming start endpoint
          const stream = await orpcClient.conversations.startWithoutRulebook({
            initialMessage: message,
          });

          const createdConversationIdRef = { current: null as number | null };
          await processStreamEvents(
            stream,
            optimisticMessage.id as string,
            createdConversationIdRef,
          );
        }
      } catch (error) {
        console.error("Failed to send message:", error);
        // Remove optimistic message on error
        setMessages((prev) => prev.filter((msg) => msg.id !== optimisticMessage.id));
        setIsWaitingForResponse(false);
      }
    },
    [
      conversationId,
      isWaitingForResponse,
      setMessages,
      setLatestAssistantOptions,
      processStreamEvents,
    ],
  );

  return {
    sendMessage,
    isWaitingForResponse,
  };
}
