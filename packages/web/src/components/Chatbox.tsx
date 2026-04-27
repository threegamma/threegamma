import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send, Trash2 } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyContent } from "@/components/ui/empty-content";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { useChatUpdates } from "@/hooks/useChatUpdates";
import { orpc } from "@/lib/api";

interface ChatboxProps {
  matchId: number;
  playerId: number;
  currentUserId: string;
}

export function Chatbox({ matchId, playerId, currentUserId }: ChatboxProps) {
  const [message, setMessage] = React.useState("");
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Connect to SSE stream for real-time chat updates
  useChatUpdates(matchId);

  // Fetch chat messages
  const { data: messages = [], isLoading } = useQuery(
    orpc.chat.getMessages.queryOptions({
      input: { matchId, limit: 100, offset: 0 },
    }),
  );

  // Send message mutation
  const sendMessageMutation = useMutation(
    orpc.chat.sendMessage.mutationOptions({
      onSuccess: () => {
        setMessage("");
        // Refresh messages
        queryClient.invalidateQueries({
          queryKey: orpc.chat.getMessages.key(),
        });
        // Scroll to bottom after new message
        setTimeout(() => {
          if (scrollAreaRef.current) {
            const scrollContainer = scrollAreaRef.current.querySelector(
              "[data-radix-scroll-area-viewport]",
            );
            if (scrollContainer) {
              scrollContainer.scrollTop = scrollContainer.scrollHeight;
            }
          }
        }, 100);
      },
      onError: (error) => {
        toast.error("Failed to send message", {
          description: error.message,
        });
      },
    }),
  );

  // Delete message mutation
  const deleteMessageMutation = useMutation(
    orpc.chat.deleteMessage.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: orpc.chat.getMessages.key(),
        });
      },
      onError: (error) => {
        toast.error("Failed to delete message", {
          description: error.message,
        });
      },
    }),
  );

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!message.trim() || sendMessageMutation.isPending) return;

    sendMessageMutation.mutate({
      matchId,
      playerId,
      message: message.trim(),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleDeleteMessage = (messageId: number) => {
    deleteMessageMutation.mutate({ messageId });
  };

  // Scroll to bottom on initial load
  React.useEffect(() => {
    if (scrollAreaRef.current && messages.length > 0 && !isLoading) {
      const scrollContainer = scrollAreaRef.current.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      if (scrollContainer) {
        setTimeout(() => {
          scrollContainer.scrollTop = scrollContainer.scrollHeight;
        }, 100);
      }
    }
  }, [isLoading, messages.length]);

  // Auto-scroll to bottom when new messages arrive (only if already at bottom)
  const prevMessagesLength = React.useRef(messages.length);
  React.useEffect(() => {
    if (scrollAreaRef.current && messages.length > prevMessagesLength.current) {
      const scrollContainer = scrollAreaRef.current.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      if (scrollContainer) {
        const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
        const isAtBottom = scrollTop + clientHeight >= scrollHeight - 5; // 5px threshold

        if (isAtBottom) {
          setTimeout(() => {
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
          }, 100);
        }
      }
    }
    prevMessagesLength.current = messages.length;
  }, [messages.length]);

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  };

  return (
    <div className={`flex flex-col bg-white h-full`}>
      <div className={"flex-1 min-h-0"}>
        <ScrollArea className="h-full px-3 py-2" ref={scrollAreaRef}>
          {isLoading ? (
            <div className="flex items-center justify-center h-full text-sm text-gray-500">
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <EmptyContent message="No messages yet" />
          ) : (
            <div className="space-y-2">
              {messages.map((msg) => (
                <div key={msg.id} className="group">
                  <div
                    className={`flex items-start justify-between ${
                      msg.messageType === "system" ? "" : ""
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <span className="font-medium">
                          {msg.messageType === "system"
                            ? "System"
                            : msg.user?.name || msg.user?.email || `Player ${msg.playerId || 0}`}
                        </span>
                        <span>{formatTime(msg.createdAt)}</span>
                      </div>
                      <div className={`text-xs break-words text-gray-900`}>{msg.message}</div>
                    </div>
                    {msg.userId === currentUserId &&
                      msg.userId !== null &&
                      msg.messageType === "user" && (
                        <Button
                          onClick={() => handleDeleteMessage(msg.id)}
                          disabled={deleteMessageMutation.isPending}
                          className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all"
                          title="Delete message"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      <div className={`p-2`}>
        <form onSubmit={handleSendMessage} className="flex space-x-2 items-end">
          <Textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            className="flex-1 text-sm min-h-[40px] max-h-[120px] resize-none"
            disabled={sendMessageMutation.isPending}
            rows={1}
          />
          <Button
            type="submit"
            size="sm"
            disabled={!message.trim() || sendMessageMutation.isPending}
            className="px-2 h-[40px]"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
