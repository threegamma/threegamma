import type { GameState, Player } from "./GameState";
import type { Phase, PhaseResult } from "./Phase";
import type { ServiceContext } from "./Services";

/**
 * Game manifest with static metadata.
 */
export interface GameManifest {
  name: string;
  description?: string;
  minPlayers?: number;
  maxPlayers?: number;
  [key: string]: unknown;
}

/**
 * Runtime behavior for a game.
 */
export interface GameRuntime<TState extends GameState> {
  phases: Record<string, Phase<TState>>;
  initialPhase: string;
  setup: (
    services: ServiceContext<TState>,
    players: Player[],
    settings: Record<string, unknown>,
  ) => Promise<TState> | TState;
  effects?: Record<string, unknown>;
  settings?: {
    parse: (input: unknown) => Record<string, unknown>;
  };
  onResign?: (
    services: ServiceContext<TState>,
    state: TState,
    playerId: number,
  ) => Promise<PhaseResult<TState>> | PhaseResult<TState>;
  clientState?: (
    state: TState,
    viewerId: number,
    isComplete: boolean,
    phase: string,
    services: ServiceContext<TState>,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
}

/**
 * Complete game definition combining manifest and runtime.
 */
export interface Game<TState extends GameState> {
  manifest: GameManifest;
  runtime: GameRuntime<TState>;
}
