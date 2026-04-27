import type { z } from "zod";
import type { GameState, Player } from "./GameState";
import type { GameManifest } from "./Manifest";
import type { GameAction, Phase, PhaseResult } from "./Phase";
import type { EffectManifest, ServiceContext } from "./services";

/**
 * Runtime behavior for a game.
 * Defines phases, setup, and optional settings.
 *
 * @typeParam TState - The game state type
 * @typeParam TAction - Discriminated union of all actions in the game
 * @typeParam TClientState - Per-player visible state type
 * @typeParam TSettings - Optional settings type for game variants
 */
export interface GameRuntime<
  TState extends GameState,
  TAction extends GameAction,
  TClientState extends object = object,
  TSettings extends Record<string, unknown> = Record<string, never>,
> {
  /** All phases in the game, indexed by phase ID */
  phases: Record<string, Phase<TState, TAction>>;

  /** ID of the initial phase when game starts */
  initialPhase: string;

  /**
   * Optional settings schema for game variants.
   * Use zod's .default() for default values.
   *
   * @example
   * ```typescript
   * settings: z.object({
   *   wordLength: z.number().min(4).max(8).default(5),
   *   maxGuesses: z.number().min(4).max(10).default(6),
   * }),
   * ```
   */
  settings?: z.ZodType<TSettings>;

  /**
   * Creates initial game state when a match starts.
   * @param services - Service context for content, LLM, etc.
   * @param players - Players in the game
   * @param settings - Parsed settings (with defaults applied)
   */
  setup: (
    services: ServiceContext<TState>,
    players: Player[],
    settings: TSettings,
  ) => Promise<TState>;

  /** Effects manifest for reusable state transformations */
  effects?: EffectManifest<TState>;

  /**
   * Produces per-player visible state.
   * Returns exactly what each player should see — secret data never leaves the server.
   *
   * The optional `services` argument is provided last to preserve compatibility
   * with existing positional `(state, viewerId, isComplete, phase)` definitions.
   * Use it to read fresh world-derived data at render time (leaderboards,
   * content updates, today's daily drop) instead of persisting that data into
   * `state` and reconciling it later.
   *
   * Treat `services` as read-only. Do not emit events, write player content,
   * cast votes, or call the LLM from `clientState` — it is invoked on every
   * poll, including bot polls and per-recipient broadcasts after actions.
   *
   * @example Refresh a leaderboard at render time
   * ```typescript
   * clientState: async (state, viewerId, isComplete, phase, services) => {
   *   const leaderboard = await services.content.get<Leaderboard>("leaderboard", state.seasonId);
   *   return { ...state, leaderboard: leaderboard ?? { entries: [] } };
   * }
   * ```
   */
  clientState?: (
    state: TState,
    viewerId: number,
    isComplete: boolean,
    phase: string,
    services: ServiceContext<TState>,
  ) => TClientState | Promise<TClientState>;

  /**
   * Handles player resignation.
   *
   * Called when a player clicks the resign button. If not provided, the framework
   * uses default behavior: resigning player gets `"quit"`, others get `"win"`.
   *
   * Common use cases for custom handling:
   * - Reveal puzzle answers when player gives up
   * - Award partial credit before ending
   * - In multiplayer, eliminate player but continue game
   *
   * @example Revealing answers on resign
   * ```typescript
   * onResign: async (services, state, playerId) => {
   *   // Reveal the solution
   *   state.solutionRevealed = true;
   *
   *   services.events.toast({ message: `The answer was ${state.secretWord}`, type: "info" });
   *   services.events.playSound("lose-sound");
   *
   *   return {
   *     state,
   *     complete: true,
   *     results: [{ playerId, outcome: "quit" }],
   *   };
   * },
   * ```
   */
  onResign?: (
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
  ) => Promise<PhaseResult<TState>>;
}

/**
 * Complete game definition combining manifest and runtime.
 *
 * @typeParam TState - The game state type
 * @typeParam TAction - Discriminated union of all actions in the game
 * @typeParam TClientState - Per-player visible state type
 * @typeParam TSettings - Optional settings type for game variants
 *
 * @example Simple game
 * ```typescript
 * export const ticTacToe: Game<TicTacToeState, TicTacToeAction> = {
 *   manifest: {
 *     name: "Tic-Tac-Toe",
 *     minPlayers: 2,
 *     maxPlayers: 2,
 *     description: { ... },
 *   },
 *   runtime: {
 *     phases: { playing: { ... } },
 *     initialPhase: "playing",
 *     setup: (players) => new TicTacToeState(players),
 *   },
 * };
 * ```
 */
export interface Game<
  TState extends GameState,
  TAction extends GameAction,
  TClientState extends object = object,
  TSettings extends Record<string, unknown> = Record<string, never>,
> {
  /** Static metadata and external dependencies */
  manifest: GameManifest;
  /** Runtime behavior */
  runtime: GameRuntime<TState, TAction, TClientState, TSettings>;
}
