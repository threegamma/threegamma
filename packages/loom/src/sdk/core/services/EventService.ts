import type {
  AnimateEventData,
  GameEvent,
  MatchCompleteEventData,
  MatchLogEventData,
  SoundEffectEventData,
  ToastEventData,
} from "@fifth-door/loom-events";
import type { SoundSlug } from "../Prefabs";

// ---------------------------------------------------------------------------
// Basic types
// ---------------------------------------------------------------------------

/** Toast notification type */
export type ToastType = "info" | "success" | "error" | "warning";

/** Attention animation effect type */
export type AnimationEffect = "shake" | "pulse" | "bounce";

// Re-export for convenience
export type {
  AnimateEventData,
  GameEvent,
  MatchCompleteEventData,
  MatchLogEventData,
  SoundEffectEventData,
  SoundSlug,
  ToastEventData,
};

// ---------------------------------------------------------------------------
// EventService method option types
// ---------------------------------------------------------------------------

/** Sound effect options. */
export interface SoundOptions {
  /** Volume (0.0 to 1.0) */
  volume?: number;
  /** Target players (if sound should only play for specific players) */
  targetPlayerIds?: number[];
}

/** Toast notification options. */
export interface ToastOptions {
  /** Toast message */
  message: string;
  /** Toast type (affects styling) */
  type?: ToastType;
  /** Duration in milliseconds (default: 3000) */
  duration?: number;
  /** Target players (if toast should only show for specific players) */
  targetPlayerIds?: number[];
}

/** Options for animate(). */
export interface AnimateOptions {
  /** Target players (if animation should only show for specific players) */
  targetPlayerIds?: number[];
}

// ---------------------------------------------------------------------------
// EventService interface
// ---------------------------------------------------------------------------

/**
 * Event service for emitting game events during phase execution.
 *
 * Events are accumulated during action/choice processing and then
 * broadcast to clients via the orchestrator. This enables:
 * - Sound effects
 * - Match logs
 * - Toast notifications
 * - Attention animations
 *
 * @example
 * ```typescript
 * async onAction(services, state, playerId, action) {
 *   // Play a sound
 *   await services.events.playSound("card-flip");
 *
 *   // Log to match history
 *   await services.events.log(`Player ${playerId} played a card`);
 *
 *   // Show toast notification
 *   await services.events.toast({ message: "Wrong answer!", type: "error" });
 *
 *   // Trigger attention animation on an element
 *   await services.events.animate("lives", "shake");
 *
 *   return { state };
 * }
 * ```
 */
export interface EventService {
  /**
   * Emit a raw game event.
   * Prefer the convenience methods (playSound, log, toast, animate) for standard events.
   * @param event - Event to emit
   */
  emit(event: GameEvent): Promise<void>;

  /**
   * Get all pending events (used by orchestrator to extract after action).
   * @returns Array of pending events
   */
  getPending(): GameEvent[];

  /**
   * Clear pending events (called by orchestrator after extraction).
   */
  clear(): void;

  /**
   * Play a sound effect.
   *
   * @param slug - Sound asset slug (see SoundSlug for available sounds)
   * @param options - Sound options (volume, target players)
   *
   * @example
   * ```typescript
   * // Play card flip sound for all players
   * await services.events.playSound("card-flip");
   *
   * // Play coin sound at half volume
   * await services.events.playSound("coin-collect", { volume: 0.5 });
   *
   * // Play sound only for specific player
   * await services.events.playSound("buzz", { targetPlayerIds: [playerId] });
   * ```
   */
  playSound(slug: SoundSlug, options?: SoundOptions): Promise<void>;

  /**
   * Log a message to the match history.
   *
   * @param message - Log message
   * @param targetPlayerIds - Player IDs who can see this log (undefined = all players)
   *
   * @example
   * ```typescript
   * // Log visible to all players
   * await services.events.log(`Player ${playerId} played the Ace of Spades`);
   *
   * // Log visible only to bots (for AI decision context)
   * await services.events.log(`Secret: the answer is 42`, [botPlayerId]);
   * ```
   */
  log(message: string, targetPlayerIds?: number[]): Promise<void>;

  /**
   * Show a toast notification.
   *
   * Toasts are temporary messages that appear on screen and auto-dismiss.
   * Use for feedback like "Wrong answer!", "Bonus points!", etc.
   *
   * @param options - Toast options
   *
   * @example
   * ```typescript
   * // Error toast
   * await services.events.toast({ message: "Oops! Wrong guess", type: "error" });
   *
   * // Success toast
   * await services.events.toast({ message: "Correct! +100 points", type: "success" });
   *
   * // Info toast with custom duration
   * await services.events.toast({ message: "Hint available", type: "info", duration: 5000 });
   *
   * // Toast for specific player only
   * await services.events.toast({
   *   message: "Your turn!",
   *   type: "info",
   *   targetPlayerIds: [currentPlayerId]
   * });
   * ```
   */
  toast(options: ToastOptions): Promise<void>;

  /**
   * Trigger an attention animation on a UI element.
   *
   * The targetId should match an element's data-animate-id attribute in the client.
   *
   * @param targetId - ID of the element to animate
   * @param effect - Animation effect type:
   *   - "shake" - Quick horizontal shake (use for errors, damage)
   *   - "pulse" - Scale pulse (use for score increases, highlights)
   *   - "bounce" - Vertical bounce (use for arrivals, selections)
   * @param options - Additional options
   *
   * @example
   * ```typescript
   * // Shake lives indicator when player loses a life
   * await services.events.animate("lives", "shake");
   *
   * // Pulse score when it increases
   * await services.events.animate("score", "pulse");
   *
   * // Bounce a newly placed piece
   * await services.events.animate(`piece-${pieceId}`, "bounce");
   * ```
   */
  animate(targetId: string, effect: AnimationEffect, options?: AnimateOptions): Promise<void>;
}
