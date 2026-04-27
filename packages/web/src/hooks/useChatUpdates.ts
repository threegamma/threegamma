import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { orpc } from "@/lib/api";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

interface SSEEvent {
  type: string;
  [key: string]: unknown;
}

export function useChatUpdates(matchId: number) {
  const queryClient = useQueryClient();

  // Build channel spec for match events (chat events come through match channel)
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!matchId || matchId <= 0) return [];
    return [{ type: "match", id: matchId }];
  }, [matchId]);

  // Handle individual event processing
  const handleEvent = React.useCallback(
    (_channel: string, rawEvent: unknown) => {
      // Unwrap oRPC's json wrapper if present
      const event = (rawEvent as { json?: SSEEvent }).json ?? rawEvent;
      const typedEvent = event as SSEEvent;

      // Filter to only chat-related events
      if (typedEvent.type !== "chat_message" && typedEvent.type !== "chat_message_deleted") {
        return;
      }

      console.log("💬 Chat SSE:", typedEvent);

      // New chat message or message deleted - refresh chat messages
      queryClient.invalidateQueries({
        queryKey: orpc.chat.getMessages.key(),
      });
    },
    [queryClient],
  );

  // Refetch chat messages when reconnecting after tab was hidden
  const handleReconnect = React.useCallback(() => {
    console.log(`🔄 Chat ${matchId} - refetching messages after reconnect`);
    queryClient.invalidateQueries({ queryKey: orpc.chat.getMessages.key() });
  }, [queryClient, matchId]);

  // Use shared SSE connection
  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect: handleReconnect,
    enabled: matchId > 0,
  });
}
