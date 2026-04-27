/**
 * Event types for game generation jobs
 */

export interface GenerationProgressEvent {
  type: "generation_progress";
  data: {
    messageType: "milestone" | "progress";
    message: string;
    phase?: string;
    todoId?: string;
  };
  gameId: number;
  timestamp: string;
}

export interface ArtifactUpdatedEvent {
  type: "artifact_updated";
  data: {
    artifactType: "state_tree" | "assets" | "layout";
    versionId: number;
  };
  gameId: number;
  timestamp: string;
}

export interface GenerationConnectionEvent {
  type: "generation_connection";
  data: {
    status: "connected";
  };
  gameId: number;
  timestamp: string;
}

export type GenerationEvent =
  | GenerationProgressEvent
  | ArtifactUpdatedEvent
  | GenerationConnectionEvent;
