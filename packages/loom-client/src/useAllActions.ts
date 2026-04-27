import type { AvailableAction, GameAction } from "@fifth-door/loom";
import { useLoomContext } from "./LoomProvider";

/**
 * Returns all available actions for the current player in this state.
 *
 * Use this when you need to check across multiple action types or iterate all actions.
 * For filtering to a specific action name, prefer `useActions(name)` which filters at runtime.
 *
 * @example
 * ```tsx
 * import type { PlayingAction } from "../state";
 *
 * const allActions = useAllActions<PlayingAction>();
 * const hasAnyAction = allActions.length > 0;
 * ```
 */
export function useAllActions<
  TAction extends GameAction = GameAction,
>(): AvailableAction<TAction>[] {
  const ctx = useLoomContext();
  return ctx.actions as AvailableAction<TAction>[];
}
