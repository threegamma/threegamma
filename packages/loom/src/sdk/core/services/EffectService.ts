import type { Effect } from "../Effect";
import type { GameState } from "../GameState";

/**
 * Service for resolving and executing effects.
 *
 * Part of the manifest-service pattern:
 * - Manifest (GameRuntime.effects): declares available effects
 * - Service (EffectService): provides resolution/execution API
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 *
 * @typeParam TState - The game state type
 */
export interface EffectService<TState extends GameState = GameState> {
  /**
   * Execute an effect by ID.
   *
   * @param effectId - ID of the effect to execute
   * @param state - Current game state
   * @param context - Context data for the effect (playerId, etc.)
   * @returns Updated game state
   * @throws Error if effect not found
   */
  execute(effectId: string, state: TState, context: Record<string, unknown>): Promise<TState>;

  /**
   * List all available effects.
   * Used by UI to show creators what effects exist.
   */
  list(): Promise<Array<{ id: string; description?: string }>>;

  /**
   * Get an effect definition by ID.
   * Used by UI to show effect details.
   */
  get(effectId: string): Promise<Effect<TState> | null>;
}

// ============================================================================
// Manifest Types
// ============================================================================

/**
 * Effect manifest declaring game effects.
 *
 * Effects are pure state transformation functions used for:
 * - Card abilities (Dominion action cards)
 * - Turn modifiers (skip, reverse)
 * - Scoring logic
 *
 * Unlike other manifests, effects contain executable code and
 * are not directly editable by creators (edit via AI agent conversation).
 *
 * @typeParam TState - The game state type
 */
export type EffectManifest<TState extends GameState = GameState> = Record<string, Effect<TState>>;
