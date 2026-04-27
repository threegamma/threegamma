import type {
  GetConversationResponse,
  MessageMetadata,
  MessageResponse,
} from "@fifth-door/schemas";
import { useEffect, useState } from "react";

// Extended interface for conversation messages that allows temporary string IDs for optimistic updates
export interface ConversationMessage extends Omit<MessageResponse, "id"> {
  id: number | string; // Allow both for temporary messages
  metadata?: Record<string, unknown> | null;
}

interface UseConversationMessagesProps {
  conversationId?: number;
  existingConversation?: GetConversationResponse;
  initialMessage?: string;
}

interface UseConversationMessagesReturn {
  messages: ConversationMessage[];
  setMessages: React.Dispatch<React.SetStateAction<ConversationMessage[]>>;
  displayMessages: ConversationMessage[];
  latestAssistantOptions: string[];
  setLatestAssistantOptions: React.Dispatch<React.SetStateAction<string[]>>;
  messagesLoaded: boolean;
}

/**
 * Hook to manage conversation message state and loading
 */
export function useConversationMessages({
  conversationId,
  existingConversation,
  initialMessage = "Hello! How can I help you today?",
}: UseConversationMessagesProps): UseConversationMessagesReturn {
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [latestAssistantOptions, setLatestAssistantOptions] = useState<string[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);

  // Track the latest assistant message options
  useEffect(() => {
    // Find the latest assistant message with options
    const assistantMessages = messages.filter((msg) => msg.role === "assistant");
    const latestAssistantMessage = assistantMessages[assistantMessages.length - 1];

    if (latestAssistantMessage?.metadata) {
      const metadata = latestAssistantMessage.metadata as MessageMetadata | null;
      if (metadata?.options && metadata.options.length > 0) {
        setLatestAssistantOptions(metadata.options);
      } else {
        setLatestAssistantOptions([]);
      }
    } else {
      setLatestAssistantOptions([]);
    }
  }, [messages]);

  // Initialize messages from database when conversation loads
  useEffect(() => {
    if (existingConversation) {
      // Only load messages from database if we don't already have any
      // (to avoid overwriting streamed messages)
      if (messages.length === 0) {
        const loadedMessages = existingConversation.messages.map((msg) => ({
          id: msg.id,
          role: msg.role as "user" | "assistant",
          content: msg.content,
          metadata: msg.metadata as Record<string, unknown> | null | undefined,
          createdAt: msg.createdAt.toISOString(),
        }));
        setMessages(loadedMessages);
      }
      setMessagesLoaded(true);
    } else if (conversationId) {
      // If we have a conversationId but no existingConversation data yet,
      // we're still loading, so don't mark as loaded
      setMessagesLoaded(false);
    } else {
      // No conversationId means new conversation, so we can mark as "loaded"
      setMessagesLoaded(true);
    }
  }, [existingConversation, conversationId, messages.length]);

  // Add initial assistant message if no conversation yet
  const displayMessages: ConversationMessage[] = conversationId
    ? messages
    : [
        {
          id: "initial",
          role: "assistant" as const,
          content: initialMessage,
          metadata: null,
          createdAt: new Date().toISOString(),
        },
      ];

  return {
    messages,
    setMessages,
    displayMessages,
    latestAssistantOptions,
    setLatestAssistantOptions,
    messagesLoaded,
  };
}
