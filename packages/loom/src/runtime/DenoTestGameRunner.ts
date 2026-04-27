/**
 * DenoTestGameRunner
 *
 * Runs game compilation and test execution via the Deno sidecar for full
 * isolation. For use in the agent's test flow with in-memory state management.
 *
 * This is the same architecture used for real matches
 * (via LoomOrchestrator + DenoPoolManager), adapted for the agent's
 * test flow.
 *
 * Multiple concurrent agent sessions can safely share a single DenoPoolManager
 * — each executeAction call is routed by a unique execution ID.
 */

import type { GameEvent } from "@fifth-door/loom-events";
import { LoomGameResolver } from "../compiler/LoomGameResolver";
import type { Game, GameAction, GameState } from "../sdk";
import type { Effect } from "../sdk/core/Effect";
import type { Player, PlayerResult } from "../sdk/core/GameState";
import type { GameManifest } from "../sdk/core/Manifest";
import type { AvailableAction } from "../sdk/core/Phase";
import type { ScriptableDateService } from "../sdk/core/services/DateService";
import type { EffectManifest } from "../sdk/core/services/EffectService";
import type {
  ScriptableRandomQueueState,
  ScriptableRandomService,
} from "../sdk/core/services/RandomService";
import type { DenoPoolManager, WorkerRequest } from "../worker/DenoPoolManager";
import type { HistoryIndex } from "./bot/types";
import { createScriptableDateService } from "./services/DateServiceImpl";
import { createEffectService, createNoopEffectService } from "./services/EffectServiceImpl";
import { EmbeddingServiceImpl, noopEmbeddingCallLogger } from "./services/EmbeddingServiceImpl";
import { createImageService } from "./services/ImageServiceImpl";
import { LLMServiceImpl, noopCallLogger, noopLLM } from "./services/LLMServiceImpl";
import { createScriptableRandomService } from "./services/RandomServiceImpl";
import { createTopicService } from "./services/TopicServiceImpl";
import { createWordService } from "./services/WordServiceImpl";

/** Compilation result (public-facing, safe to expose) */
export interface CompileResult {
  success: boolean;
  error?: string;
  manifest?: GameManifest;
}

/** Observation of game state */
export interface GameObservation {
  phase: string;
  complete: boolean;
  results?: PlayerResult[];
  state: Record<string, unknown>;
  clientState?: Record<string, unknown>;
  events: GameEvent[];
  actions?: AvailableAction[];
}

/** Content data pre-fetched from the database for use in the isolated Deno worker. */
export interface ContentData {
  rows: { contentType: string; key: string | null; data: unknown }[];
}

/** Snapshot of game state at a point in time, for history/rewind. */
interface TurnSnapshot {
  turn: number;
  state: Record<string, unknown>;
  phase: string;
  isComplete: boolean;
  action?: {
    type: string;
    playerId: number;
    gameAction?: GameAction;
  };
}

/**
 * Serializable test-session snapshot for durable restore.
 */
export interface PersistedDenoTestSessionSnapshot {
  sessionId: string;
  players: Player[];
  currentState: Record<string, unknown>;
  currentPhase: string;
  isComplete: boolean;
  results?: PlayerResult[];
  history: TurnSnapshot[];
  turnCounter: number;
  randomQueue: ScriptableRandomQueueState;
}

/**
 * Serializable snapshot for all test sessions in this runner.
 */
export interface PersistedDenoTestRunnerSnapshot {
  version: 1;
  sessions: PersistedDenoTestSessionSnapshot[];
}

/** Internal session state for a single test game. */
interface DenoTestSession {
  sourcePath: string;
  game: Game<GameState, GameAction>;
  actualServices: WorkerRequest["actualServices"];
  serializedServices: WorkerRequest["services"];
  randomService: ScriptableRandomService;
  dateService: ScriptableDateService;
  currentState: Record<string, unknown>;
  currentPhase: string;
  isComplete: boolean;
  players: Player[];
  results?: PlayerResult[];
  history: TurnSnapshot[];
  turnCounter: number;
}

function generateSessionId(): string {
  return `game-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Create an in-memory content service from pre-fetched data. */
function createInMemoryContentService(
  data: ContentData,
): WorkerRequest["actualServices"]["content"] {
  const rows = [...data.rows];
  return {
    get: async (type: string, key?: string) => {
      const row = rows.find((r) => r.contentType === type && (!key || r.key === key));
      return row?.data ?? null;
    },
    require: async (type: string, key?: string) => {
      const row = rows.find((r) => r.contentType === type && (!key || r.key === key));
      if (!row) throw new Error(`Required content not found: type=${type}, key=${key}`);
      return row.data;
    },
    set: async (type: string, data: unknown) => {
      const idx = rows.findIndex((r) => r.contentType === type && !r.key);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], data };
      } else {
        rows.push({ contentType: type, key: null, data });
      }
    },
    setKeyed: async (type: string, key: string, data: unknown) => {
      const idx = rows.findIndex((r) => r.contentType === type && r.key === key);
      if (idx >= 0) {
        rows[idx] = { ...rows[idx], data };
      } else {
        rows.push({ contentType: type, key, data });
      }
    },
    list: async (type: string) => {
      return rows.filter((r) => r.contentType === type).map((r) => ({ key: r.key, value: r.data }));
    },
    delete: async (type: string, key?: string) => {
      const idx = rows.findIndex(
        (r) => r.contentType === type && ((!key && !r.key) || r.key === key),
      );
      if (idx >= 0) {
        rows.splice(idx, 1);
        return true;
      }
      return false;
    },
  };
}

/**
 * In-memory player content service.
 * Stores data keyed by (playerId, contentType, key).
 * playerId is passed explicitly on each call (routed from IPC context).
 */
function createInMemoryPlayerContentService(): WorkerRequest["actualServices"]["playerContent"] {
  const store = new Map<string, unknown>();

  function storeKey(playerId: string, contentType: string, key?: string): string {
    return `${playerId}:${contentType}:${key ?? ""}`;
  }

  return {
    get: async (playerId, contentType, key) =>
      store.get(storeKey(playerId, contentType, key)) ?? null,
    set: async (playerId, contentType, data) => {
      store.set(storeKey(playerId, contentType), data);
    },
    setKeyed: async (playerId, contentType, key, data) => {
      store.set(storeKey(playerId, contentType, key), data);
    },
    list: async (playerId, contentType) => {
      const prefix = `${playerId}:${contentType}:`;
      const results: { key: string | null; value: unknown }[] = [];
      for (const [k, v] of store) {
        if (k.startsWith(prefix)) results.push({ key: k.slice(prefix.length) || null, value: v });
      }
      return results;
    },
    delete: async (playerId, contentType, key) =>
      store.delete(storeKey(playerId, contentType, key)),
  };
}

/**
 * In-memory voting service.
 * Stores votes keyed by (key, playerId). Enforces one vote per player per key.
 * playerId is passed explicitly on vote/getVote (routed from IPC context).
 */
function createInMemoryVotingService(): WorkerRequest["actualServices"]["voting"] {
  const votes = new Map<string, string>();

  function voteKey(playerId: string, key: string): string {
    return `${playerId}:${key}`;
  }

  return {
    vote: async (playerId, key, optionId) => {
      votes.set(voteKey(playerId, key), optionId);
    },
    getVote: async (playerId, key) => votes.get(voteKey(playerId, key)) ?? null,
    tally: async (key) => {
      const counts: Record<string, number> = {};
      const suffix = `:${key}`;
      for (const [k, optionId] of votes) {
        if (k.endsWith(suffix)) {
          counts[optionId] = (counts[optionId] ?? 0) + 1;
        }
      }
      return counts;
    },
  };
}

/** Noop content service for games without content requirements. */
const noopContentService: WorkerRequest["actualServices"]["content"] = {
  get: async () => null,
  require: async (type, key) => {
    throw new Error(`Content not available: ${type}/${key}`);
  },
  set: async () => {},
  setKeyed: async () => {},
  list: async () => [],
  delete: async () => false,
};

export class DenoTestGameRunner {
  private denoPool: DenoPoolManager;
  private resolver = new LoomGameResolver();
  private sessions = new Map<string, DenoTestSession>();

  constructor(denoPool: DenoPoolManager) {
    this.denoPool = denoPool;
  }

  /**
   * Compile game files and validate. Returns success/error and manifest without creating a session.
   */
  async compile(files: Record<string, string>): Promise<CompileResult> {
    try {
      const resolved = await this.resolver.resolve({ type: "files", files });
      return { success: true, manifest: resolved.game.manifest };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Create a new test session: compile the game, run onCreate in Deno, return initial observation.
   */
  async createSession(
    files: Record<string, string>,
    players: Player[],
    options?: { contentData?: ContentData; sessionId?: string },
  ): Promise<{ sessionId: string; observation: GameObservation }> {
    // 1. Compile to get Game metadata and source path for Deno
    const resolved = await this.resolver.resolve({ type: "files", files });
    const game = resolved.game;
    const sourcePath = resolved.sourcePath;
    if (!sourcePath) {
      throw new Error("Compilation did not produce a source path for Deno execution");
    }

    // 2. Set up services on the Node.js side (proxied to Deno via IPC)
    const randomService = createScriptableRandomService();
    const dateService = createScriptableDateService();
    const wordService = createWordService(randomService);
    const topicService = createTopicService(randomService);
    const effectService = game.runtime.effects
      ? createEffectService(game.runtime.effects as Record<string, Effect<GameState>>)
      : createNoopEffectService<GameState>();

    const contentService = options?.contentData
      ? createInMemoryContentService(options.contentData)
      : noopContentService;

    const llmService = game.manifest.llm
      ? new LLMServiceImpl(game.manifest.llm, 0, 0, noopCallLogger)
      : noopLLM;
    const embeddingService = new EmbeddingServiceImpl(0, 0, noopEmbeddingCallLogger);

    const actualServices: WorkerRequest["actualServices"] = {
      content: contentService,
      playerContent: createInMemoryPlayerContentService(),
      date: dateService,
      random: randomService,
      words: wordService,
      topics: topicService,
      llm: llmService,
      events: { emit: () => {} },
      effects: effectService as unknown as WorkerRequest["actualServices"]["effects"],
      embeddings: embeddingService,
      images: createImageService(),
      voting: createInMemoryVotingService(),
    };

    const serializedServices: WorkerRequest["services"] = {
      effects: {
        manifest: (game.runtime.effects || {}) as unknown as EffectManifest,
      },
    };

    // 3. Execute onCreate in Deno
    const playerData = players.map((p) => ({ id: p.id, username: p.username }));
    const workerResult = await this.denoPool.executeAction({
      bundlePath: sourcePath,
      action: "onCreate",
      args: { players: playerData },
      services: serializedServices,
      actualServices,
    });

    if (!workerResult.success || !workerResult.result) {
      const errorMsg = workerResult.error?.message || "Failed to create game in Deno worker";
      throw new Error(errorMsg);
    }

    const {
      state,
      currentPhase: resultPhase,
      isComplete: resultComplete,
    } = workerResult.result as {
      state: Record<string, unknown>;
      currentPhase?: string;
      isComplete?: boolean;
    };

    const currentPhase = resultPhase || game.runtime.initialPhase;
    const isComplete = resultComplete || false;

    // 4. Store session
    const sessionId = options?.sessionId ?? generateSessionId();
    this.sessions.set(sessionId, {
      sourcePath,
      game,
      actualServices,
      serializedServices,
      randomService,
      dateService,
      currentState: state,
      currentPhase,
      isComplete,
      players,
      results: isComplete
        ? ((state.results as PlayerResult[] | undefined) ?? undefined)
        : undefined,
      history: [
        {
          turn: 0,
          state: structuredClone(state),
          phase: currentPhase,
          isComplete,
        },
      ],
      turnCounter: 0,
    });

    // 5. Get initial observation
    const observation = await this.observe(sessionId, players[0].id);
    return { sessionId, observation };
  }

  /**
   * Get current game observation for a player (client state + actions from Deno in a single IPC call).
   */
  async observe(sessionId: string, playerId: number): Promise<GameObservation> {
    const session = this.getSession(sessionId);

    const result = await this.denoPool.executeAction({
      bundlePath: session.sourcePath,
      action: "getClientStateAndActions",
      currentPhase: session.currentPhase,
      serializedState: session.currentState,
      isComplete: session.isComplete,
      args: { playerId },
      services: session.serializedServices,
      actualServices: session.actualServices,
    });

    const combined = result.success
      ? (result.result as { clientState: Record<string, unknown>; actions: AvailableAction[] })
      : undefined;

    return {
      phase: session.currentPhase,
      complete: session.isComplete,
      results: session.results,
      state: session.currentState,
      clientState: combined?.clientState,
      events: [],
      actions: combined?.actions ?? [],
    };
  }

  /**
   * Take a player action. Dispatches to the phase's onAction handler.
   */
  async takeAction(
    sessionId: string,
    playerId: number,
    action: GameAction,
  ): Promise<GameObservation> {
    const session = this.getSession(sessionId);

    const result = await this.denoPool.executeAction({
      bundlePath: session.sourcePath,
      action: "onAction",
      currentPhase: session.currentPhase,
      serializedState: session.currentState,
      args: { playerId, action },
      services: session.serializedServices,
      actualServices: session.actualServices,
    });

    if (!result.success || !result.result) {
      throw new Error(result.error?.message || "Action failed in Deno worker");
    }

    this.updateSessionFromResult(session, result.result, {
      type: "action",
      playerId,
      gameAction: action,
    });

    const events = result.events ?? [];
    const observation = await this.observe(sessionId, playerId);
    return { ...observation, events };
  }

  /**
   * Get history of turns/actions.
   */
  getHistory(sessionId: string): HistoryIndex {
    const session = this.getSession(sessionId);
    return {
      currentTurn: session.turnCounter,
      turns: session.history
        .filter((s) => s.action)
        .map((s) => ({
          turn: s.turn,
          playerId: s.action!.playerId,
          type: "action" as const,
          action: s.action?.gameAction,
        })),
    };
  }

  /**
   * Rewind game to a previous turn.
   */
  rewindToTurn(sessionId: string, turn: number): void {
    const session = this.getSession(sessionId);
    const snapshot = session.history.find((s) => s.turn === turn);
    if (!snapshot) {
      throw new Error(`Turn ${turn} not found in history`);
    }
    session.currentState = structuredClone(snapshot.state);
    session.currentPhase = snapshot.phase;
    session.isComplete = snapshot.isComplete;
    session.turnCounter = turn;
    session.history = session.history.filter((s) => s.turn <= turn);
  }

  /**
   * Set game state directly (for testing scenarios).
   * Shallow-merges into the current serialized state so omitted top-level keys
   * (e.g. `players`) are preserved — matches the playtest tool contract.
   */
  setState(sessionId: string, state: Record<string, unknown>): void {
    const session = this.getSession(sessionId);
    session.currentState = { ...session.currentState, ...state };
  }

  /**
   * Set the phase directly (for testing scenarios).
   */
  setPhaseStack(sessionId: string, phases: string[]): void {
    if (phases.length > 0) {
      this.getSession(sessionId).currentPhase = phases[phases.length - 1];
    }
  }

  /**
   * Queue random results for deterministic testing.
   * The ScriptableRandomService lives on the Node.js side and is proxied to Deno via IPC.
   */
  queueRandom(
    sessionId: string,
    options: {
      shuffleResult?: unknown[];
      randomIntResult?: number;
      randomChoiceResult?: unknown;
      coinFlipResult?: boolean;
    },
  ): void {
    const session = this.getSession(sessionId);
    const { randomService } = session;

    if (options.shuffleResult !== undefined) {
      randomService.queueShuffleResult(options.shuffleResult);
    }
    if (options.randomIntResult !== undefined) {
      randomService.queueRandomInt(options.randomIntResult);
    }
    if (options.randomChoiceResult !== undefined) {
      randomService.queueRandomChoice(options.randomChoiceResult);
    }
    if (options.coinFlipResult !== undefined) {
      randomService.queueCoinFlip(options.coinFlipResult);
    }
  }

  /**
   * Set the date returned by services.date.today() for a test session.
   */
  setTestDate(sessionId: string, date: string): void {
    this.getSession(sessionId).dateService.setDate(date);
  }

  /** Get players in a session. */
  getPlayers(sessionId: string): Player[] {
    return this.getSession(sessionId).players;
  }

  /** Check if a session exists. */
  hasSession(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  /** Destroy a specific session. */
  destroySession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  /** Destroy all sessions (cleanup on agent turn end). */
  destroyAll(): void {
    this.sessions.clear();
  }

  /**
   * Export all in-memory test sessions to a serializable snapshot.
   */
  exportSnapshot(): PersistedDenoTestRunnerSnapshot {
    const sessions = Array.from(this.sessions.entries()).map(([sessionId, session]) => ({
      sessionId,
      players: structuredClone(session.players),
      currentState: structuredClone(session.currentState),
      currentPhase: session.currentPhase,
      isComplete: session.isComplete,
      results: structuredClone(session.results),
      history: structuredClone(session.history),
      turnCounter: session.turnCounter,
      randomQueue: session.randomService.getQueueState(),
    }));

    return {
      version: 1,
      sessions,
    };
  }

  /**
   * Restore sessions from a persisted snapshot.
   *
   * Rebuilds runtime services and compiled game context per session, then replaces
   * in-memory state/history/queues with the persisted snapshot payload.
   */
  async restoreFromSnapshot(
    files: Record<string, string>,
    snapshot: PersistedDenoTestRunnerSnapshot,
    options?: { contentData?: ContentData },
  ): Promise<void> {
    if (snapshot.version !== 1) {
      throw new Error(`Unsupported test session snapshot version: ${String(snapshot.version)}`);
    }

    this.destroyAll();

    for (const persisted of snapshot.sessions) {
      if (!persisted.players.length) {
        continue;
      }

      await this.createSession(files, persisted.players, {
        contentData: options?.contentData,
        sessionId: persisted.sessionId,
      });

      const session = this.getSession(persisted.sessionId);
      session.currentState = structuredClone(persisted.currentState);
      session.currentPhase = persisted.currentPhase;
      session.isComplete = persisted.isComplete;
      session.results = structuredClone(persisted.results);
      session.history = structuredClone(persisted.history);
      session.turnCounter = persisted.turnCounter;
      session.randomService.setQueueState({
        randomInt: [...persisted.randomQueue.randomInt],
        randomChoice: structuredClone(persisted.randomQueue.randomChoice),
        coinFlip: [...persisted.randomQueue.coinFlip],
        shuffle: structuredClone(persisted.randomQueue.shuffle),
      });
    }
  }

  private getSession(sessionId: string): DenoTestSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Test session ${sessionId} not found. Start a test game first.`);
    }
    return session;
  }

  /** Save a snapshot and update session state from a Deno execution result. */
  private updateSessionFromResult(
    session: DenoTestSession,
    result: unknown,
    action: TurnSnapshot["action"],
  ): void {
    // Save snapshot of current state before updating
    session.turnCounter++;
    session.history.push({
      turn: session.turnCounter,
      state: structuredClone(session.currentState),
      phase: session.currentPhase,
      isComplete: session.isComplete,
      action,
    });

    // Update from Deno result
    const { state, currentPhase, isComplete } = result as {
      state: Record<string, unknown>;
      currentPhase?: string;
      isComplete?: boolean;
    };
    session.currentState = state;
    session.currentPhase = currentPhase || session.currentPhase;
    session.isComplete = isComplete || false;
    if (isComplete) {
      session.results = (state.results as PlayerResult[] | undefined) ?? undefined;
    }
  }
}
