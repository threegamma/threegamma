import type { GameAction } from "@fifth-door/loom";
import { useLoomContext } from "./LoomProvider";
import type { ActionDispatch } from "./types";

/**
 * Returns a type-safe action dispatch function.
 *
 * Enforces correct data shape for each action name when a type parameter is provided.
 *
 * @example
 * ```typescript
 * // Type-safe with action union
 * import type { PlayingAction } from "../state";
 * const action = useAction<PlayingAction>();
 * action("play_card", { cardId: "ace" });  // ✓ compiles
 * action("play_card", { wrong: "field" }); // ✗ type error
 * ```
 */
export function useAction<TAction extends GameAction = GameAction>(): ActionDispatch<TAction> {
  const ctx = useLoomContext();
  return ctx.action as ActionDispatch<TAction>;
}
