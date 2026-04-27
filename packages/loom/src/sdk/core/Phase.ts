import type { GameState, PlayerResult } from "./GameState";
import type { ServiceContext } from "./services";

/**
 * Base type for game actions. Games define discriminated unions extending this.
 *
 * @example
 * ```typescript
 * type PlayingAction =
 *   | { name: "play_card"; data: { targetId: string } }
 *   | { name: "draw_card" };
 * ```
 */
export interface GameAction {
  name: string;
  data?: unknown;
}

/**
 * Constraints for a single input field.
 */
export type FieldConstraint =
  | { type: "text"; minLength?: number; maxLength?: number; pattern?: string }
  | { type: "number"; min?: number; max?: number }
  | { type: "select"; options: Array<{ id: string; label: string }>; min?: number; max?: number };

/**
 * Constraints describing what input the caller must provide for an action.
 * Each key is a field name, each value describes the input type and validation.
 */
export type InputConstraints = Record<string, FieldConstraint>;

/**
 * Maps a TypeScript type to the matching FieldConstraint variant.
 * Arrays require "select", numbers require "number", strings require "text".
 */
export type ConstraintForType<T> = T extends Array<unknown>
  ? Extract<FieldConstraint, { type: "select" }>
  : T extends number
    ? Extract<FieldConstraint, { type: "number" }>
    : T extends string
      ? Extract<FieldConstraint, { type: "text" }>
      : FieldConstraint;

/**
 * Type-safe input constraints derived from an action's data type.
 * - Object data: input keys must be keys of data, constraint types must match field types.
 * - Scalar data (string, number, array): any key name, but constraint type must match.
 */
type TypedInput<TData> = NonNullable<TData> extends Record<string, unknown>
  ? { [K in keyof NonNullable<TData>]?: ConstraintForType<NonNullable<TData>[K]> }
  : Record<string, ConstraintForType<NonNullable<TData>>>;

/**
 * Resolves the input constraint type for an action.
 * If the action has a data type, input is type-checked against it.
 * Otherwise, any InputConstraints are allowed.
 */
type InputForAction<T extends GameAction> = "data" extends keyof T
  ? TypedInput<T["data"]>
  : InputConstraints;

/**
 * Wraps a game action with display metadata for bots and UI.
 *
 * - Actions with `data` pre-filled are "pick one" — the bot selects from the list.
 * - Actions where the type declares `data` but it's omitted need the caller to provide it.
 * - Actions with no `data` type are simple triggers.
 *
 * Use `input` to describe constraints when the caller must provide a value.
 * When `data` has a known type, `input` is type-checked: field names must match
 * data's keys (for object data) and constraint types must match field types
 * (arrays → select, numbers → number, strings → text).
 */
export type AvailableAction<T extends GameAction = GameAction> = T extends T
  ? {
      name: T["name"];
      label: string;
      description?: string;
      input?: InputForAction<T>;
    } & ("data" extends keyof T
      ? undefined extends T["data"]
        ? { data?: T["data"] }
        : { data: T["data"] }
      : unknown)
  : never;

/**
 * Phase navigation — exactly one of push/pop/reset, or none to stay.
 * Uses `never` to enforce mutual exclusion: you can't combine transitions.
 */
type PhaseNavigation =
  | { push: string; pop?: never; reset?: never }
  | { pop: true; push?: never; reset?: never }
  | { reset: string; push?: never; pop?: never }
  | { push?: never; pop?: never; reset?: never };

/**
 * Result of handling an event in a phase.
 *
 * @example Stay in current phase
 * ```typescript
 * return { state };
 * ```
 *
 * @example Push a child phase onto the stack
 * ```typescript
 * return { state, push: "selectSuit" };
 * ```
 *
 * @example Pop current phase, return to parent
 * ```typescript
 * return { state, pop: true };
 * ```
 *
 * @example Clear stack and start fresh (new round/turn)
 * ```typescript
 * return { state, reset: "playing" };
 * ```
 *
 * @example End the game
 * ```typescript
 * return {
 *   state,
 *   complete: true,
 *   results: [
 *     { playerId: winnerId, outcome: "win" },
 *     { playerId: loserId, outcome: "loss" },
 *   ],
 * };
 * ```
 */
export type PhaseResult<TState extends GameState> = {
  /** Updated game state */
  state: TState;

  /** Whether the game is complete */
  complete?: boolean;
  /** Player results if game is complete */
  results?: PlayerResult[];
} & PhaseNavigation;

/**
 * Creates the canonical bundle of typed helpers for a game: `{ phase, action, helper }`.
 *
 * Declare once at the top of every server file that defines phases, actions, or
 * phase-context helpers. The destructured helpers carry the game's state and
 * action types so call sites stay generic-free, and each `phase` / `action`
 * literal is type-checked individually — no union-dump errors when a single
 * `data` field is wrong.
 *
 * `helper` produces functions with the exact `(services, state, ...extras)`
 * shape that phase methods receive, so the agent never has to import
 * `ServiceContext` or extract types via `Parameters<typeof phases.X.onAction>`
 * (which fails because those methods are optional on `Phase`).
 *
 * If a helper does not need `services` or `state`, prefix the parameter with `_`
 * and ignore it. Pure utilities that touch neither should remain plain functions.
 *
 * @example
 * ```typescript
 * import { createGameFactories } from "@fifth-door/loom";
 * import type { MyState, MyAction } from "../state";
 *
 * const { phase, action, helper } = createGameFactories<MyState, MyAction>();
 *
 * // Returns PhaseResult, advances the trick
 * const endTrick = helper(async (services, state) => {
 *   await services.events.emit("trick_ended", { trickId: state.currentTrickId });
 *   return { state: { ...state, currentTrickId: state.currentTrickId + 1 } };
 * });
 *
 * // Uses services only; ignores state
 * const judgeAnswer = helper(
 *   async (services, _state, extras: { guess: string; answers: string[] }) => {
 *     return services.llm.call("judgeAnswer", extras);
 *   },
 * );
 *
 * export const phases = {
 *   playing: phase({
 *     async getActions(_services, state, _playerId) {
 *       return state.hand.map((card) =>
 *         action({
 *           name: "play_card",
 *           label: `Play ${card.rank}`,
 *           data: { cardId: card.id },
 *         }),
 *       );
 *     },
 *     async onAction(services, state, _playerId, a) {
 *       if (a.name === "end_trick") return endTrick(services, state);
 *       return { state };
 *     },
 *   }),
 * };
 * ```
 */
export function createGameFactories<TState extends GameState, TAction extends GameAction>() {
  return {
    phase: (p: Phase<TState, TAction>): Phase<TState, TAction> => p,
    action: (a: AvailableAction<TAction>): AvailableAction<TAction> => a,
    helper: <TArgs extends unknown[], TReturn>(
      fn: (services: ServiceContext<TState>, state: TState, ...args: TArgs) => TReturn,
    ): typeof fn => fn,
  };
}

/**
 * A phase is a mode of interaction within the game.
 *
 * Each phase defines:
 * - How to handle player actions (onAction)
 * - What actions are available (getActions)
 * - Optional lifecycle hook (onEnter)
 *
 * Phases form a stack at runtime. The initial phase is at the bottom,
 * and child phases are pushed on top.
 *
 * @typeParam TState - The game state type
 * @typeParam TAction - Discriminated union of actions this phase handles
 */
export interface Phase<TState extends GameState, TAction extends GameAction> {
  /**
   * Called when this phase becomes active (pushed onto stack).
   * Use for phase-specific initialization like generating content.
   */
  onEnter?(services: ServiceContext<TState>, state: TState): Promise<PhaseResult<TState>>;

  /**
   * Returns the actions available to a player in the current state.
   * Used by bots, agents, and the client to discover valid moves.
   *
   * Non-interactive phases (roundStart, dealCards) should return [].
   */
  getActions(
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
  ): Promise<AvailableAction<TAction>[]>;

  /**
   * Handles a player action.
   *
   * @example
   * ```typescript
   * async onAction(services, state, playerId, action) {
   *   if (action.name === "play_card") {
   *     // action.data is narrowed to { targetId: string }
   *     const card = findCard(state, action.data.targetId);
   *   }
   * }
   * ```
   */
  onAction?(
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
    action: TAction,
  ): Promise<PhaseResult<TState>>;
}
