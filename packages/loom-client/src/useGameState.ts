import type { PlayerResult } from "@fifth-door/loom";
import { useLoomContext } from "./LoomProvider";
import type { ActionMeta } from "./types";

interface GameStateResult<T> {
  state: T;
  viewerId: number;
  isComplete: boolean;
  results: PlayerResult[] | null;
  actionMeta?: ActionMeta;
}

/**
 * Read typed game state from LoomProvider.
 * The type parameter should match the shape returned by the game's clientState function.
 */
export function useGameState<T = Record<string, unknown>>(): GameStateResult<T> {
  const ctx = useLoomContext();
  return {
    state: ctx.state as T,
    viewerId: ctx.viewerId,
    isComplete: ctx.isComplete,
    results: ctx.results,
    actionMeta: ctx.actionMeta,
  };
}
