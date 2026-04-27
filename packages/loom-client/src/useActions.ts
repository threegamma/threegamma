import type { AvailableAction, GameAction } from "@fifth-door/loom";
import { useLoomContext } from "./LoomProvider";

/**
 * Returns available actions filtered by name.
 *
 * Pass your action union type and the specific action name to filter to.
 * The name is constrained to valid names from your action union.
 *
 * @example
 * ```tsx
 * import type { PlayingAction } from "../state";
 *
 * // Get only "play_card" actions
 * const playActions = useActions<PlayingAction>("play_card");
 * const playableIds = new Set(playActions.map(a => a.data.cardId));
 *
 * // Check if an action is available
 * const canDraw = useActions<PlayingAction>("draw_card").length > 0;
 * ```
 */
export function useActions<TAction extends GameAction>(
  name: TAction["name"],
): AvailableAction<TAction>[] {
  if (name == null) {
    throw new Error(
      'useActions() requires a name argument — e.g. useActions<MyAction>("actionName"). ' +
        "Use useAllActions() to get all available actions.",
    );
  }
  const ctx = useLoomContext();
  return ctx.actions.filter((a) => a.name === name) as AvailableAction<TAction>[];
}
