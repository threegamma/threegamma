import { connectRealtime } from "@devvit/web/client";
import React from "react";
import type { MatchEvent } from "@fifth-door/loom-events";

interface UseRealtimeMatchUpdatesOptions {
  matchId: number | undefined;
  playerId: number | undefined;
  onEvent?: (event: MatchEvent) => void;
}

export function useRealtimeMatchUpdates({
  matchId,
  playerId,
  onEvent,
}: UseRealtimeMatchUpdatesOptions) {
  // Use ref for callback to avoid reconnections when callback identity changes
  const onEventRef = React.useRef(onEvent);
  React.useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  // Track connection state with refs to persist across re-renders
  const connectionRef = React.useRef<{ disconnect: () => Promise<void> } | null>(null);
  const connectingChannelRef = React.useRef<string | null>(null);
  const connectedChannelRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!matchId || !playerId) {
      return;
    }

    const channel = `match-${matchId}`;

    // Skip if already connected or connecting to this channel
    if (connectedChannelRef.current === channel || connectingChannelRef.current === channel) {
      return;
    }

    let isMounted = true;

    async function subscribe() {
      // Disconnect existing connection if switching channels
      if (connectionRef.current && connectedChannelRef.current !== channel) {
        try {
          await connectionRef.current.disconnect();
        } catch {
          // Ignore disconnect errors
        }
        connectionRef.current = null;
        connectedChannelRef.current = null;
      }

      // Mark as connecting before starting
      connectingChannelRef.current = channel;

      try {
        const connection = await connectRealtime({
          channel,
          onConnect: () => {
            if (isMounted) {
              console.log(`✅ Connected to ${channel} realtime channel`);
              connectedChannelRef.current = channel;
              connectingChannelRef.current = null;
            }
          },
          onDisconnect: () => {
            try {
              console.log(`🔌 Disconnected from ${channel} realtime channel`);
              // Only clear refs if this is the current connection
              if (connectedChannelRef.current === channel) {
                connectedChannelRef.current = null;
                connectionRef.current = null;
              }
            } catch {
              // Ignore errors in disconnect handler
            }
          },
          onMessage: (data) => {
            try {
              if (!isMounted) return;

              // Type guard to ensure data matches MatchEvent format
              if (
                typeof data === "object" &&
                data !== null &&
                "type" in data &&
                "matchId" in data &&
                typeof data.type === "string" &&
                typeof data.matchId === "number"
              ) {
                const event = data as MatchEvent;
                console.log(`📨 Received match event:`, event.type);
                onEventRef.current?.(event);
              } else {
                console.warn("Received invalid match event format:", data);
              }
            } catch (error) {
              console.error("Error handling realtime message:", error);
            }
          },
        });

        if (isMounted) {
          connectionRef.current = connection;
        } else {
          // Component unmounted during connection, clean up
          connectingChannelRef.current = null;
          connection.disconnect().catch(() => {});
        }
      } catch (error) {
        connectingChannelRef.current = null;
        console.error(`❌ Failed to connect to ${channel} realtime:`, error);
      }
    }

    subscribe();

    return () => {
      isMounted = false;
      // Only disconnect on unmount, not on re-renders
      // The connection persists in the ref
    };
  }, [matchId, playerId]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (connectionRef.current) {
        connectionRef.current.disconnect().catch(() => {});
        connectionRef.current = null;
        connectedChannelRef.current = null;
        connectingChannelRef.current = null;
      }
    };
  }, []);
}

