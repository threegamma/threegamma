import type { MessageResponse } from "@fifth-door/schemas";
import { useCallback, useEffect, useRef } from "react";
import { MessageBubble } from "./MessageBubble";
import { TypingIndicator } from "./TypingIndicator";

// Extended interface for frontend use that allows temporary string IDs
interface FrontendMessage extends Omit<MessageResponse, "id"> {
  id: number | string; // Allow both for temporary messages
}

interface ChatMessagesProps {
  messages: FrontendMessage[];
  isLoading?: boolean;
}

export function ChatMessages({ messages, isLoading = false }: ChatMessagesProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    // Use requestAnimationFrame to ensure DOM is updated before scrolling
    requestAnimationFrame(() => {
      // Add a small delay to ensure Milkdown content is fully rendered
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 100);
    });
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  });

  return (
    <div className="flex-1 overflow-y-auto py-6 min-h-0">
      <div className="max-w-none px-6 space-y-4">
        {messages
          .filter((message) => message.content.trim().length > 0) // Hide empty messages
          .map((message) => (
            <MessageBubble
              key={`${message.id}-${message.metadata ? JSON.stringify(message.metadata) : "no-metadata"}`}
              message={message}
            />
          ))}

        {isLoading && <TypingIndicator />}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
