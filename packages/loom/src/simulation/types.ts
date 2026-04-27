import type { PlayerResult } from "../sdk/core/GameState";
import type { GameCoverage } from "./coverage";

/**
 * Outcome of a single simulation run.
 */
export type SimulationOutcome = "completed" | "max_turns" | "error" | "dead_end" | "stuck";

/**
 * Record of a single action or input taken during simulation.
 */
export interface ActionRecord {
  turn: number;
  playerId: number;
  phase: string;
  type: "action" | "input";
  actionName?: string;
  targetId?: string;
  pieceId?: string;
  inputId?: string;
  inputValue?: string | number | string[];
  /** Whether game state was unchanged after this interaction */
  stale: boolean;
}

/**
 * Result of a single simulation run.
 */
export interface SimulationResult {
  id: number;
  outcome: SimulationOutcome;
  turnCount: number;
  durationMs: number;
  phaseHistory: string[];
  actionHistory: ActionRecord[];
  results?: PlayerResult[];
  error?: { message: string; turn: number; phase: string };
  staleCount: number;
}

/**
 * Grouped error for reporting.
 */
export interface ErrorGroup {
  message: string;
  count: number;
  exampleTurn: number;
  examplePhase: string;
}

/**
 * Dead end: a phase where no actions or inputs were available.
 */
export interface DeadEndGroup {
  phase: string;
  count: number;
  /** Turn distribution across dead-end sims for this phase */
  turnStats: { min: number; median: number; max: number };
  /** Last action/input taken before the dead end, by name -> count */
  lastActions: Map<string, number>;
}

/** Handler names that can be defined on a Phase. */
export type PhaseHandlerName = "onAction" | "onEnter";

/** Static metadata about a game's phases, extracted before simulation. */
export interface PhaseMetadata {
  /** All phase IDs defined in the game */
  allPhases: string[];
  /** Which handlers each phase defines */
  handlers: Record<string, PhaseHandlerName[]>;
}

/** Per-phase handler coverage: which handlers were defined and which were exercised. */
export interface PhaseHandlerCoverage {
  defined: PhaseHandlerName[];
  exercised: PhaseHandlerName[];
}

/** Per-phase breakdown of which action names and input IDs were exercised. */
export interface PhaseInteractionCoverage {
  actions: Map<string, number>;
  inputs: Map<string, number>;
}

/**
 * Aggregated simulation report.
 */
export interface SimulationReport {
  gameName: string;
  simulationCount: number;
  totalDurationMs: number;

  outcomes: Record<SimulationOutcome, number>;

  /** Average turns per simulation (all outcomes) */
  avgTurns: number;

  /** Turn count stats (completed simulations only) */
  turnStats?: {
    min: number;
    max: number;
    median: number;
    p95: number;
    mean: number;
  };

  /** Per-simulation duration stats in milliseconds */
  durationStats: {
    min: number;
    max: number;
    median: number;
    p95: number;
    mean: number;
  };

  /** Per-player-slot outcome counts */
  playerOutcomes: Map<number, Record<string, number>>;

  /** Phase -> number of simulations that visited it */
  phaseCoverage: Map<string, number>;

  /** "phaseA -> phaseB" -> count */
  phaseTransitions: Map<string, number>;

  deadEnds: DeadEndGroup[];
  errors: ErrorGroup[];
  stuckCount: number;
  stuckPhases: Map<string, number>;

  /** Phases defined in the game but never visited during simulation */
  unvisitedPhases: string[];

  /** Per-phase handler coverage (defined vs exercised) */
  handlerCoverage: Map<string, PhaseHandlerCoverage>;

  /** Percentage of defined handlers that were exercised (0-100) */
  handlerCoveragePct: number;

  /** Per-phase action name and input ID breakdown */
  interactionCoverage: Map<string, PhaseInteractionCoverage>;

  /** V8 code coverage for game source files (populated by simulate.ts when --coverage is passed) */
  gameCoverage?: GameCoverage;
}

/**
 * Options passed to harness.run().
 */
export interface RunOptions {
  maxTurns?: number;
}
