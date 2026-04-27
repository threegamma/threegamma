import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { orpc } from "@/lib/api";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

interface SSEEvent {
  type: string;
  [key: string]: unknown;
}

interface UseLobbyUpdatesOptions {
  lobbyId: number | null;
  enabled?: boolean;
}

export function useLobbyUpdates({ lobbyId, enabled = true }: UseLobbyUpdatesOptions) {
  const queryClient = useQueryClient();

  // Determine if SSE should be active
  const isEnabled = enabled && lobbyId !== null && lobbyId > 0;
  const safeLobbyId = lobbyId ?? 0;

  // Build channel spec for lobby events
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!isEnabled) return [];
    return [{ type: "lobby", id: safeLobbyId }];
  }, [isEnabled, safeLobbyId]);

  // Handle individual event processing
  const handleEvent = React.useCallback(
    (_channel: string, rawEvent: unknown) => {
      // Unwrap oRPC's json wrapper if present
      const event = (rawEvent as { json?: SSEEvent }).json ?? rawEvent;
      const typedEvent = event as SSEEvent;

      console.log("Lobby SSE event received:", typedEvent);

      // Handle query invalidation based on event type
      switch (typedEvent.type) {
        case "player_ready_changed":
        case "player_joined":
        case "player_left":
          queryClient.invalidateQueries({
            queryKey: orpc.lobbies.getById.key(),
          });
          break;

        case "lobby_status_changed":
        case "match_started":
          queryClient.invalidateQueries({
            queryKey: orpc.lobbies.getById.key(),
          });
          queryClient.invalidateQueries({
            queryKey: orpc.lobbies.current.key(),
          });
          break;
      }
    },
    [queryClient],
  );

  // Refetch lobby state when reconnecting after tab was hidden
  const handleReconnect = React.useCallback(() => {
    console.log(`Lobby ${safeLobbyId} - refetching state after reconnect`);
    queryClient.invalidateQueries({ queryKey: orpc.lobbies.getById.key() });
    queryClient.invalidateQueries({ queryKey: orpc.lobbies.current.key() });
  }, [queryClient, safeLobbyId]);

  // Use shared SSE connection
  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect: handleReconnect,
    enabled: isEnabled,
  });
}
