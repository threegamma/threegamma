import React from "react";
import { type ChannelSpec, useSharedSSE } from "./useSharedSSE";

interface GenerationProgressEvent {
  type: "generation_progress";
  data: {
    messageType: "milestone" | "progress";
    message: string;
  };
  gameId: number;
  timestamp: string;
}

interface ArtifactUpdatedEvent {
  type: "artifact_updated";
  data: {
    artifactType: "state_tree" | "assets" | "layout";
    versionId: number;
  };
  gameId: number;
  timestamp: string;
}

interface JobUpdatedEvent {
  type: "job_updated";
  data: {
    jobId: number;
    type: string;
    status: string;
    currentStep: string | null;
    progress: number;
    error: string | null;
  };
  gameId: number;
  timestamp: string;
}

interface RulebookUpdatedEvent {
  type: "rulebook_updated";
  data: {
    versionId: number;
  };
  gameId: number;
  timestamp: string;
}

type GenerationSSEEvent =
  | GenerationProgressEvent
  | ArtifactUpdatedEvent
  | JobUpdatedEvent
  | RulebookUpdatedEvent
  | { type: string; [key: string]: unknown };

export interface JobData {
  jobId: number;
  type: string;
  status: string;
  currentStep: string | null;
  progress: number;
  error: string | null;
}

interface UseGenerationUpdatesOptions {
  gameId: number;
  onProgressMessage?: (
    messageType: "milestone" | "progress",
    message: string,
    timestamp: string,
  ) => void;
  onArtifactUpdated?: (artifactType: "state_tree" | "assets" | "layout", versionId: number) => void;
  onJobUpdated?: (jobData: JobData) => void;
  onRulebookUpdated?: (versionId: number) => void;
  onReconnect?: () => void;
}

export function useGenerationUpdates({
  gameId,
  onProgressMessage,
  onArtifactUpdated,
  onJobUpdated,
  onRulebookUpdated,
  onReconnect,
}: UseGenerationUpdatesOptions) {
  // Build channel spec for game events
  const channels = React.useMemo<ChannelSpec[]>(() => {
    if (!gameId || gameId <= 0) return [];
    return [{ type: "game", id: gameId }];
  }, [gameId]);

  // Handle individual event processing
  const handleEvent = React.useCallback(
    (_channel: string, rawEvent: unknown) => {
      // Unwrap oRPC's json wrapper if present
      const event = (rawEvent as { json?: GenerationSSEEvent }).json ?? rawEvent;
      const typedEvent = event as GenerationSSEEvent;

      // Filter to only generation-related events
      if (
        typedEvent.type !== "generation_progress" &&
        typedEvent.type !== "artifact_updated" &&
        typedEvent.type !== "job_updated" &&
        typedEvent.type !== "rulebook_updated"
      ) {
        return;
      }

      console.log("🎮 Generation SSE:", typedEvent);

      if (typedEvent.type === "generation_progress") {
        const progressEvent = typedEvent as GenerationProgressEvent;
        if (onProgressMessage) {
          onProgressMessage(
            progressEvent.data.messageType,
            progressEvent.data.message,
            progressEvent.timestamp,
          );
        }
      } else if (typedEvent.type === "artifact_updated") {
        const artifactEvent = typedEvent as ArtifactUpdatedEvent;
        if (onArtifactUpdated) {
          onArtifactUpdated(artifactEvent.data.artifactType, artifactEvent.data.versionId);
        }
      } else if (typedEvent.type === "job_updated") {
        const jobEvent = typedEvent as JobUpdatedEvent;
        if (onJobUpdated) {
          onJobUpdated(jobEvent.data);
        }
      } else if (typedEvent.type === "rulebook_updated") {
        const rulebookEvent = typedEvent as RulebookUpdatedEvent;
        if (onRulebookUpdated) {
          onRulebookUpdated(rulebookEvent.data.versionId);
        }
      }
    },
    [onProgressMessage, onArtifactUpdated, onJobUpdated, onRulebookUpdated],
  );

  // Use shared SSE connection
  useSharedSSE({
    channels,
    onEvent: handleEvent,
    onConnect: onReconnect,
    enabled: gameId > 0,
  });
}
