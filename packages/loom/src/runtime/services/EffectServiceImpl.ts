import type { Effect } from "../../sdk/core/Effect";
import type { GameState } from "../../sdk/core/GameState";
import type { EffectService } from "../../sdk/core/services/EffectService";

/**
 * Create an EffectService from effect definitions.
 * All methods are async to match SDK interface.
 *
 * @param effects - Effect manifest from GameRuntime
 * @returns EffectService implementation
 */
export function createEffectService<TState extends GameState>(
  effects: Record<string, Effect<TState>>,
): EffectService<TState> {
  return {
    async execute(
      effectId: string,
      state: TState,
      context: Record<string, unknown>,
    ): Promise<TState> {
      const effect = effects[effectId];
      if (!effect) {
        throw new Error(`Effect "${effectId}" not found`);
      }
      return effect.execute(state, context);
    },

    async list(): Promise<Array<{ id: string; description?: string }>> {
      return Object.entries(effects).map(([id, effect]) => ({
        id,
        description: effect.description,
      }));
    },

    async get(effectId: string): Promise<Effect<TState> | null> {
      return effects[effectId] ?? null;
    },
  };
}

/**
 * Create a no-op EffectService for games without effects.
 */
export function createNoopEffectService<TState extends GameState>(): EffectService<TState> {
  return {
    async execute(effectId: string): Promise<TState> {
      throw new Error(`Effect "${effectId}" not found (no effects configured)`);
    },
    async list(): Promise<Array<{ id: string; description?: string }>> {
      return [];
    },
    async get(): Promise<Effect<TState> | null> {
      return null;
    },
  };
}
