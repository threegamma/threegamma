import type { GameEvent } from "@fifth-door/loom-events";
import type { EventService } from "../../sdk/core/services/EventService";

/**
 * No-op event service for local testing.
 * Events are silently dropped.
 */
export const noopEvents: EventService = {
  emit(): Promise<void> {
    return Promise.resolve();
  },

  getPending(): GameEvent[] {
    return [];
  },

  clear(): void {
    // No-op
  },

  playSound(): Promise<void> {
    return Promise.resolve();
  },

  log(): Promise<void> {
    return Promise.resolve();
  },

  toast(): Promise<void> {
    return Promise.resolve();
  },

  animate(): Promise<void> {
    return Promise.resolve();
  },
};
