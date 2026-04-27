import type { SnapshotData } from "@fifth-door/agent-tools";

/** Timeout for snapshot requests (10 seconds) */
const SNAPSHOT_TIMEOUT_MS = 10_000;

/**
 * Minimal pub/sub interface needed by the snapshot service.
 * Satisfied by MatchEventBroadcaster at runtime without importing simulation.
 */
export interface EventSubscriber {
  subscribe(
    channel: string,
    onEvent: (event: { type: string; data?: Record<string, unknown> }) => void,
  ): Promise<() => void>;
}

/**
 * Coordinates snapshot requests between the background-job agent and the frontend.
 *
 * Uses Redis pub/sub for cross-process communication:
 * 1. Agent calls snapshot tool -> createRequester subscribes to `snapshot:{sessionId}`
 * 2. Frontend captures screenshot -> API publishes data to the same channel
 * 3. Subscriber receives data -> Promise resolves -> tool returns result
 */
export class SnapshotService {
  constructor(private matchEventBroadcaster: EventSubscriber) {}

  createRequester(sessionId: number): () => Promise<SnapshotData | null> {
    return async (): Promise<SnapshotData | null> => {
      const channel = `snapshot:${sessionId}`;

      let resolveData!: (data: SnapshotData | null) => void;
      const dataPromise = new Promise<SnapshotData | null>((resolve) => {
        resolveData = resolve;
      });

      const unsubscribe = await this.matchEventBroadcaster.subscribe(channel, (event) => {
        if (event.type === "snapshot_data" && event.data) {
          resolveData(event.data as unknown as SnapshotData);
        }
      });

      const timeout = setTimeout(() => resolveData(null), SNAPSHOT_TIMEOUT_MS);

      try {
        return await dataPromise;
      } finally {
        clearTimeout(timeout);
        await unsubscribe();
      }
    };
  }
}
