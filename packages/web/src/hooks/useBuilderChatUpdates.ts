import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { orpc } from "@/lib/api";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

interface SSEEvent {
  type: string;
  [key: string]: unknown;
}

export function useBuilderChatUpdates(gameId: number) {
  const queryClient = useQueryClient();

  // Build channel spec for game events
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!gameId || gameId <= 0) return [];
    return [{ type: "game", id: gameId }];
  }, [gameId]);

  // Handle individual event processing
  const handleEvent = React.useCallback(
    (_channel: string, rawEvent: unknown) => {
      // Unwrap oRPC's json wrapper if present
      const event = (rawEvent as { json?: SSEEvent }).json ?? rawEvent;
      const typedEvent = event as SSEEvent;

      // Filter to only conversation-related events
      if (
        typedEvent.type !== "conversation_message" &&
        typedEvent.type !== "conversation_message_deleted"
      ) {
        return;
      }

      console.log("🛠️ Builder Chat SSE:", typedEvent);

      // New conversation message or message deleted - refresh conversation messages
      queryClient.invalidateQueries({
        queryKey: orpc.conversations.getMessagesByGame.key(),
      });
    },
    [queryClient],
  );

  // Refetch conversation messages when reconnecting after tab was hidden
  const handleReconnect = React.useCallback(() => {
    console.log(`🔄 Builder Chat ${gameId} - refetching messages after reconnect`);
    queryClient.invalidateQueries({ queryKey: orpc.conversations.getMessagesByGame.key() });
  }, [queryClient, gameId]);

  // Use shared SSE connection
  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect: handleReconnect,
    enabled: gameId > 0,
  });
}
