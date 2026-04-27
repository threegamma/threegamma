import React from "react";

interface ActionProgress {
  stage: string;
  message: string;
  timestamp: string;
}

interface UseActionProgressOptions {
  matchId: number | undefined;
  pollIntervalMs?: number;
  maxPollDurationMs?: number;
}

interface UseActionProgressResult {
  progressMessage: string | null;
  startPolling: () => void;
  stopPolling: () => void;
  isPolling: boolean;
}

/**
 * Hook for polling action progress during long-running operations.
 * Polls the server for progress updates while an action is executing.
 *
 * @param matchId - The match ID to poll progress for
 * @param pollIntervalMs - How often to poll (default: 2000ms / 2 seconds)
 * @param maxPollDurationMs - Maximum time to poll before giving up (default: 60000ms / 60 seconds)
 */
export function useActionProgress({
  matchId,
  pollIntervalMs = 2000,
  maxPollDurationMs = 60000,
}: UseActionProgressOptions): UseActionProgressResult {
  const [progressMessage, setProgressMessage] = React.useState<string | null>(null);
  const [isPolling, setIsPolling] = React.useState(false);

  // Use refs to track polling state without triggering re-renders
  const pollingRef = React.useRef(false);
  const startTimeRef = React.useRef<number | null>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopPolling = React.useCallback(() => {
    pollingRef.current = false;
    startTimeRef.current = null;
    setIsPolling(false);
    setProgressMessage(null);

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const pollProgress = React.useCallback(async () => {
    if (!pollingRef.current || !matchId) {
      return;
    }

    // Check if we've exceeded max poll duration
    if (startTimeRef.current && Date.now() - startTimeRef.current > maxPollDurationMs) {
      console.log("[ActionProgress] ⏰ Max poll duration exceeded, stopping");
      stopPolling();
      return;
    }

    try {
      const res = await fetch(`/api/match/progress?matchId=${matchId}`);
      if (!res.ok) {
        console.error("[ActionProgress] Failed to fetch progress:", res.status);
        // Continue polling despite errors
      } else {
        const data = (await res.json()) as { progress: ActionProgress | null };

        if (data.progress) {
          console.log("[ActionProgress] ⏳ Progress:", data.progress.message);
          setProgressMessage(data.progress.message);
        } else {
          // No progress means action completed or not started
          // Keep the last message until stopPolling is called
        }
      }
    } catch (error) {
      console.error("[ActionProgress] Error polling progress:", error);
      // Continue polling despite errors
    }

    // Schedule next poll if still polling
    if (pollingRef.current) {
      timeoutRef.current = setTimeout(pollProgress, pollIntervalMs);
    }
  }, [matchId, pollIntervalMs, maxPollDurationMs, stopPolling]);

  const startPolling = React.useCallback(() => {
    if (!matchId) {
      console.warn("[ActionProgress] Cannot start polling: no matchId");
      return;
    }

    // Reset state
    pollingRef.current = true;
    startTimeRef.current = Date.now();
    setIsPolling(true);
    setProgressMessage(null);

    console.log("[ActionProgress] 🚀 Starting progress polling for match", matchId);

    // Start polling after a short delay to give the server time to set progress
    timeoutRef.current = setTimeout(pollProgress, 500);
  }, [matchId, pollProgress]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      pollingRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return {
    progressMessage,
    startPolling,
    stopPolling,
    isPolling,
  };
}
