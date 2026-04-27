import React from "react";

/**
 * Generic SSE event shape - all SSE streams emit events with at least these fields
 */
export type SSEEvent = {
  type: string;
  data?: Record<string, unknown>;
  timestamp?: string;
  [key: string]: unknown;
};

/**
 * Type helper for SSE stream factories
 * Simplifies the type assertion needed when wrapping oRPC client calls
 */
export type SSEStream<T = SSEEvent> = PromiseLike<AsyncGenerator<T>>;

// Exponential backoff calculator
function calculateBackoff(attempt: number): number {
  const baseDelay = 1000; // 1 second
  const maxDelay = 30000; // 30 seconds
  const delay = Math.min(baseDelay * 2 ** attempt, maxDelay);
  return delay;
}

interface UseSSEConnectionOptions<T> {
  streamFactory: () => SSEStream<T>;
  onEvent: (event: T) => void;
  connectionName: string;
  onReconnect: () => void; // Required - must handle catching up on missed events
  enabled?: boolean; // When false, connection will not be established
}

/**
 * Generic hook for managing SSE connections with automatic reconnection and exponential backoff.
 * Handles connection lifecycle, error recovery, and cleanup.
 */
export function useSSEConnection<T>({
  streamFactory,
  onEvent,
  connectionName,
  onReconnect,
  enabled = true,
}: UseSSEConnectionOptions<T>) {
  // Use refs for callbacks to avoid stale closure issues during async iteration
  const onEventRef = React.useRef(onEvent);
  const onReconnectRef = React.useRef(onReconnect);

  React.useLayoutEffect(() => {
    onEventRef.current = onEvent;
    onReconnectRef.current = onReconnect;
  }, [onEvent, onReconnect]);

  React.useEffect(() => {
    if (!enabled) {
      return;
    }

    let shouldReconnect = true;
    let reconnectAttempt = 0;
    let iterator: AsyncGenerator<T, unknown, unknown> | null = null;
    let isTabVisible = !document.hidden;
    let isPaused = false;

    async function connectWithRetry() {
      while (shouldReconnect) {
        // If paused (tab hidden), wait before trying to connect
        if (isPaused) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }

        try {
          // Log connection attempt
          if (reconnectAttempt > 0) {
            console.log(
              `🔄 Reconnecting to ${connectionName} SSE (attempt ${reconnectAttempt + 1})`,
            );
          } else {
            console.log(`🔌 Connecting to ${connectionName} SSE`);
          }

          // Establish connection
          iterator = await streamFactory();

          // Connection successful - reset retry counter
          reconnectAttempt = 0;
          console.log(`✅ Connected to ${connectionName} SSE`);

          // Process events from the stream
          for await (const event of iterator) {
            // Check if paused during iteration
            if (isPaused) {
              break;
            }
            onEventRef.current(event);
          }

          // Stream ended naturally (not an error)
          console.log(`🔌 ${connectionName} SSE stream ended`);

          // Wait before reconnecting
          if (shouldReconnect && !isPaused) {
            const delay = calculateBackoff(reconnectAttempt);
            console.log(`⏳ Reconnecting in ${delay / 1000}s...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            reconnectAttempt++;
          }
        } catch (error) {
          // Suppress AbortError during intentional cleanup (unmount, tab hidden, etc.)
          const isAbortError =
            error instanceof Error &&
            (error.name === "AbortError" ||
              error.message.includes("aborted") ||
              error.message.includes("cancelled"));
          const isIntentionalCleanup = !shouldReconnect || isPaused;

          // Only log non-abort errors or unexpected aborts
          if (!(isAbortError && isIntentionalCleanup)) {
            console.error(`❌ ${connectionName} SSE error:`, error);
          }

          // Calculate backoff delay and wait before retrying
          if (shouldReconnect && !isPaused) {
            const delay = calculateBackoff(reconnectAttempt);
            console.log(`⏳ Retrying connection in ${delay / 1000}s...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            reconnectAttempt++;
          }
        }
      }
    }

    // Handle tab visibility changes
    function handleVisibilityChange() {
      const wasVisible = isTabVisible;
      isTabVisible = !document.hidden;

      if (wasVisible && !isTabVisible) {
        // Tab became hidden - pause and close connection
        console.log(`👁️ Tab hidden - pausing ${connectionName} SSE`);
        isPaused = true;
        iterator?.return(null);
        iterator = null;
      } else if (!wasVisible && isTabVisible) {
        // Tab became visible - unpause (existing loop will reconnect)
        console.log(`👁️ Tab visible - resuming ${connectionName} SSE`);
        isPaused = false;

        // Trigger refetch to catch up on missed events
        onReconnectRef.current();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Start initial connection only if tab is visible
    if (isTabVisible) {
      connectWithRetry();
    } else {
      isPaused = true;
    }

    // Cleanup function
    return () => {
      console.log(`🔌 Disconnecting from ${connectionName} SSE`);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      shouldReconnect = false;
      iterator?.return(null);
    };
  }, [streamFactory, connectionName, enabled]);
}
