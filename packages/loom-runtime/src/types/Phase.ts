import type { GameState, PlayerResult } from "./GameState";
import type { ServiceContext } from "./Services";

/**
 * Runtime phase type declarations. Derived and redefined from @fifth-door/loom/sdk/core/Phase.ts.
 */

/**
 * Phase navigation — exactly one of push/pop/reset, or none to stay.
 */
type PhaseNavigation =
  | { push: string; pop?: never; reset?: never }
  | { pop: true; push?: never; reset?: never }
  | { reset: string; push?: never; pop?: never }
  | { push?: never; pop?: never; reset?: never };

/**
 * Result of handling an event in a phase.
 */
export type PhaseResult<TState extends GameState> = {
  state: TState;
  complete?: boolean;
  results?: PlayerResult[];
} & PhaseNavigation;

export interface GameAction {
  name: string;
  data?: unknown;
}

export type FieldConstraint =
  | { type: "text"; minLength?: number; maxLength?: number; pattern?: string }
  | { type: "number"; min?: number; max?: number }
  | { type: "select"; options: Array<{ id: string; label: string }>; min?: number; max?: number };

export type InputConstraints = Record<string, FieldConstraint>;

export type AvailableAction<T extends GameAction = GameAction> = T extends T
  ? {
      name: T["name"];
      label: string;
      description?: string;
      input?: InputConstraints;
    } & ("data" extends keyof T
      ? undefined extends T["data"]
        ? { data?: T["data"] }
        : { data: T["data"] }
      : unknown)
  : never;

/**
 * A phase is a mode of interaction within the game.
 */
export interface Phase<TState extends GameState, TAction extends GameAction = GameAction> {
  onEnter?(services: ServiceContext<TState>, state: TState): Promise<PhaseResult<TState>>;

  getActions(
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
  ): Promise<AvailableAction<TAction>[]>;

  onAction?(
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
    action: TAction,
  ): Promise<PhaseResult<TState>> | PhaseResult<TState>;
}
