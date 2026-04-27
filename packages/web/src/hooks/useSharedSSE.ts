import React from "react";
import { getApiUrl } from "@/lib/env";
import {
  type ChannelSpec,
  channelSpecToKey,
  channelsEqual,
  getSSEWorker,
  supportsSharedWorker,
  type WorkerToTabMessage,
} from "@/lib/shared-sse";

export type { ChannelSpec };

interface UseSharedSSEOptions {
  channels: ChannelSpec[];
  onEvent: (channel: string, event: unknown) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
  enabled?: boolean;
}

/**
 * Hook for subscribing to SSE events via the Shared Worker.
 *
 * This hook manages the communication with the SSE Shared Worker and routes
 * events to the appropriate handlers. All business logic remains in the
 * component - the worker only handles connection management and event routing.
 *
 * If SharedWorker is not supported (rare), falls back to a direct SSE connection.
 */
export function useSharedSSE({
  channels,
  onEvent,
  onConnect,
  onDisconnect,
  onError,
  enabled = true,
}: UseSharedSSEOptions): void {
  // Use refs for callbacks to avoid stale closures
  const onEventRef = React.useRef(onEvent);
  const onConnectRef = React.useRef(onConnect);
  const onDisconnectRef = React.useRef(onDisconnect);
  const onErrorRef = React.useRef(onError);

  React.useLayoutEffect(() => {
    onEventRef.current = onEvent;
    onConnectRef.current = onConnect;
    onDisconnectRef.current = onDisconnect;
    onErrorRef.current = onError;
  }, [onEvent, onConnect, onDisconnect, onError]);

  // Track previous channels to detect changes
  const prevChannelsRef = React.useRef<ChannelSpec[]>([]);

  React.useEffect(() => {
    if (!enabled || channels.length === 0) {
      return;
    }

    // Use SharedWorker if available, otherwise fall back to direct connection
    if (supportsSharedWorker()) {
      const worker = getSSEWorker();
      if (!worker) {
        return;
      }

      const port = worker.port;

      // Handle messages from worker
      const handleMessage = (e: MessageEvent<WorkerToTabMessage>) => {
        const message = e.data;

        switch (message.type) {
          case "event":
            onEventRef.current(message.channel, message.data);
            break;
          case "connected":
            onConnectRef.current?.();
            break;
          case "disconnected":
            onDisconnectRef.current?.();
            break;
          case "error":
            onErrorRef.current?.(message.message);
            break;
        }
      };

      port.addEventListener("message", handleMessage);
      port.start();

      // Subscribe to channels
      port.postMessage({ type: "subscribe", channels });

      // Track current channels
      prevChannelsRef.current = channels;

      return () => {
        // Unsubscribe from channels
        port.postMessage({ type: "unsubscribe", channels });
        port.removeEventListener("message", handleMessage);
      };
    }

    // Fallback: direct SSE connection (no SharedWorker)
    return createFallbackConnection({
      channels,
      onEvent: onEventRef.current,
      onConnect: onConnectRef.current,
      onDisconnect: onDisconnectRef.current,
      onError: onErrorRef.current,
    });
  }, [enabled, channels]);

  // Handle channel changes without full reconnect
  React.useEffect(() => {
    if (!enabled || !supportsSharedWorker()) {
      return;
    }

    const worker = getSSEWorker();
    if (!worker) {
      return;
    }

    const prevChannels = prevChannelsRef.current;

    // Check if channels actually changed
    if (channelsEqual(prevChannels, channels)) {
      return;
    }

    // Find channels to add and remove
    const prevKeys = new Set(prevChannels.map(channelSpecToKey));
    const newKeys = new Set(channels.map(channelSpecToKey));

    const toAdd = channels.filter((c) => !prevKeys.has(channelSpecToKey(c)));
    const toRemove = prevChannels.filter((c) => !newKeys.has(channelSpecToKey(c)));

    if (toRemove.length > 0) {
      worker.port.postMessage({ type: "unsubscribe", channels: toRemove });
    }

    if (toAdd.length > 0) {
      worker.port.postMessage({ type: "subscribe", channels: toAdd });
    }

    prevChannelsRef.current = channels;
  }, [enabled, channels]);
}

/**
 * Fallback SSE connection for browsers without SharedWorker support.
 */
function createFallbackConnection({
  channels,
  onEvent,
  onConnect,
  onDisconnect,
  onError,
}: {
  channels: ChannelSpec[];
  onEvent: (channel: string, event: unknown) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (message: string) => void;
}): () => void {
  let aborted = false;
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;

  const connect = async () => {
    const apiUrl = getApiUrl();

    try {
      const response = await fetch(`${apiUrl}/rpc/events/subscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({ json: { channels } }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`SSE request failed: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("Response body is null");
      }

      reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!aborted) {
        const { done, value } = await reader.read();

        if (done) {
          onDisconnect?.();
          break;
        }

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const jsonStr = line.slice(6);
              const event = JSON.parse(jsonStr);
              const eventData = event.json ?? event;

              if (eventData.type === "connection") {
                onConnect?.();
              } else if (eventData.channel) {
                onEvent(eventData.channel, eventData);
              }
            } catch {
              // Ignore parse errors
            }
          }
        }
      }
    } catch (error) {
      if (!aborted) {
        onError?.(error instanceof Error ? error.message : "Connection failed");
      }
    }
  };

  connect();

  return () => {
    aborted = true;
    reader?.cancel();
  };
}
