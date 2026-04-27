import type { AgentSessionEvent, ChannelEvent } from "@fifth-door/schemas";
import React from "react";
import { channelSpecToKey } from "@/lib/shared-sse";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

interface UseAgentSessionUpdatesOptions {
  sessionId: string | null;
  onEvent: (event: AgentSessionEvent) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
  enabled?: boolean;
}

/**
 * Hook for subscribing to agent session events via the unified SSE system.
 * Events have { type, data?, timestamp } format.
 */
export function useAgentSessionUpdates({
  sessionId,
  onEvent,
  onConnect,
  onDisconnect,
  onError,
  enabled = true,
}: UseAgentSessionUpdatesOptions): void {
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!sessionId) return [];
    return [{ type: "agent-session", id: sessionId }];
  }, [sessionId]);

  const handleEvent = React.useCallback(
    (channel: string, rawEvent: unknown) => {
      if (!sessionId) return;
      const expectedChannel = channelSpecToKey({ type: "agent-session", id: sessionId });
      if (channel !== expectedChannel) {
        return;
      }
      const event = (rawEvent as { json?: ChannelEvent }).json ?? rawEvent;
      onEvent(event as AgentSessionEvent);
    },
    [onEvent, sessionId],
  );

  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect,
    onDisconnect,
    onError,
    enabled: enabled && !!sessionId,
  });
}
