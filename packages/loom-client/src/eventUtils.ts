import type { GameEvent } from "@fifth-door/loom-events";

/**
 * Check if an event targets the current viewer.
 *
 * Both `viewerId` and `targetPlayerIds` use the same ID space: the 1-indexed
 * player slot (`Player.id` in the SDK, `playerSlot` in the platform). This is
 * NOT the database user ID — it's the position in the match (1, 2, 3, etc.).
 *
 * - `viewerId` comes from the host via `useGameState()` / `useLoomContext()`
 * - `targetPlayerIds` is set server-side via `services.events.*({ targetPlayerIds: [playerId] })`
 *
 * Returns true when the event applies to this viewer:
 * - No targeting specified (broadcast to all)
 * - `targetPlayerIds` includes the viewer
 * - Legacy: `data.visibleTo` includes the viewer (for old `match_log` events)
 */
export function eventTargetsViewer(event: GameEvent, viewerId: number): boolean {
  const ids = event.targetPlayerIds;
  if (ids !== undefined && ids.length > 0) {
    return ids.includes(viewerId);
  }
  const d = event.data as Record<string, unknown>;
  if (Array.isArray(d.visibleTo) && d.visibleTo.length > 0) {
    return (d.visibleTo as number[]).includes(viewerId);
  }
  return true;
}
