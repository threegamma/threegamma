import type { AvailableAction } from "@fifth-door/loom";
import type { GameEvent, MatchEvent } from "@fifth-door/loom-events";
import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { toast } from "sonner";
import { orpc } from "@/lib/api";
import { useMatchStateStore } from "@/stores/matchStateStore";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

// Throttle utility
function throttle<T extends (...args: unknown[]) => void>(fn: T, limit: number): T {
  let inThrottle: boolean;
  return ((...args: Parameters<T>) => {
    if (!inThrottle) {
      fn(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  }) as T;
}

interface SSEEvent {
  type: string;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

interface StateUpdateData {
  gameState: Record<string, unknown> | null;
  actions?: AvailableAction[];
  stateHash: string;
  actionMeta?: {
    actionName: string;
    playerId: number;
    params: Record<string, unknown>;
  };
  events?: GameEvent[];
}

interface ActionProgressData {
  stage: string;
  message: string;
}

interface MatchCompleteData {
  winnerIds?: number[];
  results?: Array<{
    playerId: number;
    outcome: "win" | "loss" | "draw" | "complete" | "eliminated" | "quit";
    score?: number;
    placement?: number;
  }>;
}

interface UseMatchUpdatesOptions {
  matchId: number | null;
  playerSlot: number | null;
  onPlaySound?: (soundSlug: string, volume?: number) => void;
  onActionProgress?: (data: ActionProgressData) => void;
  onMatchComplete?: (data: MatchCompleteData) => void;
  enabled?: boolean;
}

export function useMatchUpdates({
  matchId,
  playerSlot,
  onPlaySound,
  onActionProgress,
  onMatchComplete,
  enabled = true,
}: UseMatchUpdatesOptions) {
  const queryClient = useQueryClient();
  const updateState = useMatchStateStore((state) => state.update);
  const loadState = useMatchStateStore((state) => state.load);

  // Determine if SSE should be active
  const isEnabled =
    enabled && matchId !== null && matchId > 0 && playerSlot !== null && playerSlot > 0;

  const safeMatchId = matchId ?? 0;
  const safePlayerSlot = playerSlot ?? 0;

  // Build channel spec for match events (including player-specific channel)
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!isEnabled) return [];
    return [{ type: "match-player", id: safeMatchId, playerSlot: safePlayerSlot }];
  }, [isEnabled, safeMatchId, safePlayerSlot]);

  const throttledInvalidateLogs = React.useMemo(
    () =>
      throttle(() => {
        queryClient.invalidateQueries({
          queryKey: orpc.matches.logs.key({
            input: {
              matchId: safeMatchId,
              playerSlot: safePlayerSlot.toString(),
              offset: 0,
              limit: 50,
            },
          }),
        });
      }, 100),
    [queryClient, safeMatchId, safePlayerSlot],
  );

  // Handle individual event processing
  const handleEvent = React.useCallback(
    (_channel: string, rawEvent: unknown) => {
      // Unwrap oRPC's json wrapper if present
      const event = (rawEvent as { json?: SSEEvent }).json ?? rawEvent;
      const typedEvent = event as SSEEvent;

      // Handle query invalidation based on event type
      switch (typedEvent.type) {
        case "player_ready_changed":
        case "player_joined":
        case "player_left":
        case "match_status_changed":
        case "match_started":
          queryClient.invalidateQueries({
            queryKey: orpc.matches.getById.key(),
          });
          break;

        case "state_update": {
          const stateData = typedEvent.data as unknown as StateUpdateData;
          updateState(stateData);
          break;
        }

        case "game_modification_completed":
          // Re-fetch match state after game modification
          if (safeMatchId > 0 && safePlayerSlot > 0) {
            loadState(safeMatchId, safePlayerSlot);
          }
          break;

        case "match_log":
          // Match log event received - throttled refetch from server
          throttledInvalidateLogs();
          break;

        case "sound_effect": {
          const soundEvent = typedEvent as unknown as Extract<MatchEvent, { type: "sound_effect" }>;

          if (
            !soundEvent.targetPlayerIds?.length ||
            soundEvent.targetPlayerIds.includes(safePlayerSlot)
          ) {
            if (onPlaySound) {
              onPlaySound(soundEvent.data.sound, soundEvent.data.volume);
            }
          }
          break;
        }

        case "action_progress": {
          const progressData = typedEvent.data as unknown as ActionProgressData;
          if (onActionProgress) {
            onActionProgress(progressData);
          }
          break;
        }

        case "match_complete": {
          const completeData = typedEvent.data as unknown as MatchCompleteData;
          if (onMatchComplete) {
            onMatchComplete(completeData);
          }
          break;
        }

        case "bot_cap_reached":
          toast.info("Bot actions paused", {
            id: "bot-cap-reached",
            description:
              "Bots have taken the maximum number of actions. Toggle a bot off and on to continue.",
            duration: 10000,
            closeButton: true,
          });
          break;
      }
    },
    [
      queryClient,
      safeMatchId,
      safePlayerSlot,
      throttledInvalidateLogs,
      updateState,
      loadState,
      onPlaySound,
      onActionProgress,
      onMatchComplete,
    ],
  );

  // Skip refetch on first SSE connect (GamePlayer already loads state); refetch on reconnects.
  const connectedKeyRef = React.useRef("");

  const handleReconnect = React.useCallback(() => {
    queryClient.invalidateQueries({ queryKey: orpc.matches.getById.key() });
    const key = `${safeMatchId}:${safePlayerSlot}`;
    if (connectedKeyRef.current !== key) {
      connectedKeyRef.current = key;
      return;
    }
    if (safeMatchId > 0 && safePlayerSlot > 0) {
      loadState(safeMatchId, safePlayerSlot);
    }
  }, [queryClient, safeMatchId, safePlayerSlot, loadState]);

  // Use shared SSE connection
  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect: handleReconnect,
    enabled: isEnabled,
  });
}
