import type { PlayerResult } from "@fifth-door/loom";
import type { GameEvent, SoundEffectPlayback, ToastEvent } from "@fifth-door/loom-events";

/**
 * Result of processing game events.
 */
export interface ProcessedEvents {
  matchComplete?: {
    results?: PlayerResult[];
    dailyStats?: {
      streakDays: number;
      gamesPlayed: number;
      gamesWon: number;
      gamesTied: number;
      gamesLost: number;
      points: number;
    };
  };
  toasts: ToastEvent[];
  sounds: SoundEffectPlayback[];
}

/**
 * Extract toast events from game events.
 */
export function extractToasts(events: GameEvent[]): ToastEvent[] {
  return events
    .filter((e): e is Extract<GameEvent, { type: "toast" }> => e.type === "toast")
    .map((e) => ({
      message: e.data.message ?? "",
      type: e.data.type,
      duration: e.data.duration ?? 3000,
      targetPlayerIds: e.targetPlayerIds,
    }));
}

/**
 * Extract sound effects from game events.
 */
export function extractSounds(events: GameEvent[]): SoundEffectPlayback[] {
  return events
    .filter((e): e is Extract<GameEvent, { type: "sound_effect" }> => e.type === "sound_effect")
    .map((e) => ({
      slug: e.data.sound,
      volume: e.data.volume ?? 0.5,
      targetPlayerIds: e.targetPlayerIds,
    }));
}

/**
 * Extract match complete data from game events.
 */
export function extractMatchComplete(
  events: GameEvent[],
): ProcessedEvents["matchComplete"] | undefined {
  const matchCompleteEvent = events.find(
    (e): e is Extract<GameEvent, { type: "match_complete" }> => e.type === "match_complete",
  );
  if (!matchCompleteEvent) return undefined;

  return {
    results: matchCompleteEvent.data.results as PlayerResult[] | undefined,
    dailyStats: matchCompleteEvent.data.dailyStats as
      | NonNullable<ProcessedEvents["matchComplete"]>["dailyStats"]
      | undefined,
  };
}

/**
 * Process all game events and return structured data.
 */
export function processGameEvents(events: GameEvent[] | undefined): ProcessedEvents {
  if (!events || events.length === 0) {
    return { toasts: [], sounds: [] };
  }

  return {
    matchComplete: extractMatchComplete(events),
    toasts: extractToasts(events),
    sounds: extractSounds(events),
  };
}

/**
 * Play sounds from processed events for a specific viewer.
 */
export function playSoundsForViewer(
  sounds: SoundEffectPlayback[],
  viewingPlayer: number,
  playSound: (slug: string, volume: number) => void,
): void {
  for (const sound of sounds) {
    if (!sound.targetPlayerIds?.length || sound.targetPlayerIds.includes(viewingPlayer)) {
      playSound(sound.slug, sound.volume);
    }
  }
}
