/**
 * Entry point for Web Workers in the pool.
 * This code runs inside each Web Worker's isolated V8 context.
 *
 * All service calls are proxied back to the main thread via postMessage.
 */

/// <reference lib="deno.worker" />

import type { GameEvent } from "@fifth-door/loom-events";
import type {
  ContentItem,
  Game,
  GameState,
  Player,
  ServiceContext,
} from "@fifth-door/loom-runtime";
import { LoomRoom } from "@fifth-door/loom-runtime";
import type { ExecuteParams, ExecuteResult } from "../protocol.ts";
import { deserializeState, serializeValue } from "../serialize.ts";
import type { MainToWorkerMessage, WorkerToMainMessage } from "./types.ts";

// ============================================================================
// Worker State
// ============================================================================

let currentGame: Game<GameState> | null = null;
const pendingServiceCalls = new Map<
  string,
  {
    resolve: (result: unknown) => void;
    reject: (error: Error) => void;
  }
>();

// ============================================================================
// Service Proxy via postMessage
// ============================================================================

let serviceCallCounter = 0;

async function sendServiceCall<T>(
  parentRequestId: string,
  service: string,
  method: string,
  args: unknown[],
  context?: Record<string, unknown>,
): Promise<T> {
  const callId = `worker-${service}-${method}-${++serviceCallCounter}-${Date.now()}`;

  return new Promise((resolve, reject) => {
    pendingServiceCalls.set(callId, { resolve: resolve as (r: unknown) => void, reject });

    const message: WorkerToMainMessage = {
      type: "serviceCall",
      id: callId,
      callId,
      parentRequestId,
      service,
      method,
      args,
      context,
    };
    self.postMessage(message);
  });
}

// ============================================================================
// Local Event Service (events collected locally, returned with result)
// ============================================================================

class LocalEventService {
  private pending: GameEvent[] = [];

  emit(event: GameEvent): Promise<void> {
    this.pending.push(event);
    return Promise.resolve();
  }

  getPending(): GameEvent[] {
    return this.pending;
  }

  clear(): void {
    this.pending = [];
  }

  playSound(
    slug: string,
    options?: { volume?: number; targetPlayerIds?: number[] },
  ): Promise<void> {
    return this.emit({
      type: "sound_effect",
      data: { sound: slug, volume: options?.volume },
      targetPlayerIds: options?.targetPlayerIds,
    });
  }

  log(message: string, targetPlayerIds?: number[]): Promise<void> {
    return this.emit({
      type: "match_log",
      data: { text: message },
      targetPlayerIds,
    });
  }

  toast(options: {
    message: string;
    type?: string;
    duration?: number;
    targetPlayerIds?: number[];
  }): Promise<void> {
    return this.emit({
      type: "toast",
      data: {
        message: options.message,
        type: options.type ?? "info",
        duration: options.duration ?? 3000,
      },
      targetPlayerIds: options.targetPlayerIds,
    });
  }

  animate(
    targetId: string,
    effect: string,
    options?: { targetPlayerIds?: number[] },
  ): Promise<void> {
    return this.emit({
      type: "animate",
      data: { targetId, effect },
      targetPlayerIds: options?.targetPlayerIds,
    });
  }
}

// ============================================================================
// Create Services (all proxy to main thread except events)
// ============================================================================

let currentPlayerId: number | null = null;

function playerContext(): { playerId: number } | undefined {
  return currentPlayerId !== null ? { playerId: currentPlayerId } : undefined;
}

function createPlayerContentProxy(parentRequestId: string) {
  const ctx = playerContext;
  return {
    get: <T>(contentType: string, key?: string) =>
      sendServiceCall<T | null>(parentRequestId, "playerContent", "get", [contentType, key], ctx()),
    set: <T>(contentType: string, data: T) =>
      sendServiceCall<void>(parentRequestId, "playerContent", "set", [contentType, data], ctx()),
    setKeyed: <T>(contentType: string, key: string, data: T) =>
      sendServiceCall<void>(
        parentRequestId,
        "playerContent",
        "setKeyed",
        [contentType, key, data],
        ctx(),
      ),
    list: <T>(contentType: string) =>
      sendServiceCall<ContentItem<T>[]>(
        parentRequestId,
        "playerContent",
        "list",
        [contentType],
        ctx(),
      ),
    delete: (contentType: string, key?: string) =>
      sendServiceCall<boolean>(
        parentRequestId,
        "playerContent",
        "delete",
        [contentType, key],
        ctx(),
      ),
  };
}

async function createServices<TState extends GameState>(
  parentRequestId: string,
): Promise<ServiceContext<TState>> {
  return {
    content: {
      get: <T>(contentType: string, key?: string) =>
        sendServiceCall<T | null>(parentRequestId, "content", "get", [contentType, key]),
      require: <T>(contentType: string, key?: string) =>
        sendServiceCall<T>(parentRequestId, "content", "require", [contentType, key]),
      set: <T>(contentType: string, data: T) =>
        sendServiceCall<void>(parentRequestId, "content", "set", [contentType, data]),
      setKeyed: <T>(contentType: string, key: string, data: T) =>
        sendServiceCall<void>(parentRequestId, "content", "setKeyed", [contentType, key, data]),
      list: <T>(contentType: string) =>
        sendServiceCall<ContentItem<T>[]>(parentRequestId, "content", "list", [contentType]),
      delete: (contentType: string, key?: string) =>
        sendServiceCall<boolean>(parentRequestId, "content", "delete", [contentType, key]),
    },
    playerContent: createPlayerContentProxy(parentRequestId),
    date: {
      today: () => sendServiceCall<string>(parentRequestId, "date", "today", []),
      now: () => sendServiceCall<number>(parentRequestId, "date", "now", []),
    },
    llm: {
      call: <T>(callId: string, context: Record<string, unknown>) =>
        sendServiceCall<T>(parentRequestId, "llm", "call", [callId, context]),
    },
    effects: {
      execute: (effectId: string, state: TState, context: Record<string, unknown>) =>
        sendServiceCall<TState>(parentRequestId, "effects", "execute", [effectId, state, context]),
      list: () => sendServiceCall(parentRequestId, "effects", "list", []),
      get: (effectId: string) => sendServiceCall(parentRequestId, "effects", "get", [effectId]),
    },
    events: new LocalEventService(),
    random: {
      randomInt: (min: number, max: number) =>
        sendServiceCall<number>(parentRequestId, "random", "randomInt", [min, max]),
      randomChoice: <T>(array: T[]) =>
        sendServiceCall<T>(parentRequestId, "random", "randomChoice", [array]),
      weightedChoice: <T>(items: Array<{ item: T; weight: number }>) =>
        sendServiceCall<T>(parentRequestId, "random", "weightedChoice", [items]),
      coinFlip: () => sendServiceCall<boolean>(parentRequestId, "random", "coinFlip", []),
      shuffle: async <T>(array: T[]) => {
        const indices = await sendServiceCall<number[]>(
          parentRequestId,
          "random",
          "shuffleIndices",
          [array.length],
        );
        return indices.map((i) => array[i]);
      },
    },
    words: {
      isValidWord: (word: string) =>
        sendServiceCall<boolean>(parentRequestId, "words", "isValidWord", [word]),
      getRandomWord: (options?: Record<string, unknown>) =>
        sendServiceCall<string>(parentRequestId, "words", "getRandomWord", [options]),
      getRandomWords: (count: number, options?: Record<string, unknown>) =>
        sendServiceCall<string[]>(parentRequestId, "words", "getRandomWords", [count, options]),
      getWordsByPattern: (pattern: string, limit?: number) =>
        sendServiceCall<string[]>(parentRequestId, "words", "getWordsByPattern", [pattern, limit]),
      getAnagrams: (letters: string, options?: Record<string, unknown>) =>
        sendServiceCall<string[]>(parentRequestId, "words", "getAnagrams", [letters, options]),
      getWordFrequency: (word: string) =>
        sendServiceCall<string | undefined>(parentRequestId, "words", "getWordFrequency", [word]),
    },
    topics: {
      getRandomTopics: (count: number, options?: Record<string, unknown>) =>
        sendServiceCall(parentRequestId, "topics", "getRandomTopics", [count, options]),
      getTopicsByCategory: (category: string, count?: number) =>
        sendServiceCall(parentRequestId, "topics", "getTopicsByCategory", [category, count]),
      getCategories: () =>
        sendServiceCall<string[]>(parentRequestId, "topics", "getCategories", []),
    },
    embeddings: {
      similarity: (a: string, b: string) =>
        sendServiceCall<number>(parentRequestId, "embeddings", "similarity", [a, b]),
      mostSimilar: (query: string, candidates: string[]) =>
        sendServiceCall(parentRequestId, "embeddings", "mostSimilar", [query, candidates]),
      rankBySimilarity: (query: string, candidates: string[]) =>
        sendServiceCall(parentRequestId, "embeddings", "rankBySimilarity", [query, candidates]),
    },
    images: {
      getPhoto: (options?: Record<string, unknown>) =>
        sendServiceCall<string>(parentRequestId, "images", "getPhoto", [options]),
    },
    voting: {
      vote: (key: string, optionId: string) =>
        sendServiceCall<void>(parentRequestId, "voting", "vote", [key, optionId], playerContext()),
      getVote: (key: string) =>
        sendServiceCall<string | null>(
          parentRequestId,
          "voting",
          "getVote",
          [key],
          playerContext(),
        ),
      tally: (key: string, options?: { matchOnly?: boolean }) =>
        sendServiceCall<Record<string, number>>(parentRequestId, "voting", "tally", [key, options]),
    },
  };
}

// ============================================================================
// Game Loading and Extraction
// ============================================================================

function isGame(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;

  if (obj.manifest && obj.runtime) {
    const manifest = obj.manifest as Record<string, unknown>;
    const runtime = obj.runtime as Record<string, unknown>;
    return (
      typeof manifest.name === "string" &&
      typeof runtime.phases === "object" &&
      typeof runtime.initialPhase === "string" &&
      typeof runtime.setup === "function"
    );
  }

  return false;
}

function extractGame(module: Record<string, unknown>): Game<GameState> {
  if (module.default && isGame(module.default)) {
    return module.default as Game<GameState>;
  }

  const candidates = ["gameConfig", "game", "config"];
  for (const name of candidates) {
    if (module[name] && isGame(module[name])) {
      return module[name] as Game<GameState>;
    }
  }

  for (const [_key, value] of Object.entries(module)) {
    if (isGame(value)) {
      return value as Game<GameState>;
    }
  }

  throw new Error("No Game found in module exports");
}

// ============================================================================
// Message Handlers
// ============================================================================

async function handleLoadBundle(id: string, bundlePath: string): Promise<void> {
  try {
    const module = await import(`file://${bundlePath}`);
    currentGame = extractGame(module);

    const response: WorkerToMainMessage = {
      type: "loadBundleResult",
      id,
      success: true,
      gameName: currentGame.manifest.name,
    };
    self.postMessage(response);
  } catch (error) {
    const response: WorkerToMainMessage = {
      type: "loadBundleResult",
      id,
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(response);
  }
}

async function handleExecute(id: string, params: ExecuteParams): Promise<void> {
  const startTime = Date.now();

  try {
    if (!currentGame) {
      throw new Error("No game bundle loaded");
    }

    const services = await createServices<GameState>(params.executionId);
    const eventService = services.events as LocalEventService;
    const room = new LoomRoom(currentGame, services);

    if (params.serializedState) {
      const hydratedState = deserializeState(params.serializedState);
      room.setState(hydratedState as GameState);

      if (params.currentPhase) {
        room.setPhaseStack([params.currentPhase]);
      }

      if (params.isComplete) {
        room.setIsComplete(true);
      }
    }

    let result: unknown;

    switch (params.action) {
      case "onCreate": {
        console.log(
          `[Worker] onCreate args keys: ${Object.keys(params.args)}, settings: ${JSON.stringify(params.args.settings)}`,
        );
        const players = params.args.players as Player[] | undefined;
        const settings = params.args.settings as Record<string, unknown> | undefined;
        if (!players) {
          throw new Error("onCreate requires players");
        }
        await room.onCreate(players, settings);

        const state = room.getState();
        const serialized: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(state)) {
          serialized[key] = serializeValue(value);
        }

        result = {
          state: serialized,
          currentPhase: room.getCurrentPhaseId(),
        };
        break;
      }

      case "onAction": {
        const { playerId, action } = params.args as {
          playerId?: number;
          action?: { name: string; data?: unknown };
        };

        if (playerId === undefined) throw new Error("onAction requires playerId");
        if (!action?.name) throw new Error("onAction requires action with name");

        currentPlayerId = playerId;
        const eventResult = await room.onAction(playerId, action);

        const serializedState: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(eventResult.state)) {
          serializedState[key] = serializeValue(value);
        }

        result = {
          ...eventResult,
          state: serializedState,
          currentPhase: room.getCurrentPhaseId(),
          isComplete: room.getIsComplete(),
        };
        break;
      }

      case "onResign": {
        const { playerId } = params.args as { playerId?: number };
        if (playerId === undefined) throw new Error("onResign requires playerId");

        currentPlayerId = playerId;
        const resignResult = await room.onResign(playerId);

        const serializedState: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(resignResult.state)) {
          serializedState[key] = serializeValue(value);
        }

        result = {
          ...resignResult,
          state: serializedState,
          currentPhase: room.getCurrentPhaseId(),
          isComplete: room.getIsComplete(),
        };
        break;
      }

      case "getClientStateAndActions": {
        const { playerId } = params.args as { playerId?: number };
        if (playerId === undefined) throw new Error("getClientStateAndActions requires playerId");

        currentPlayerId = playerId;
        const [clientState, actions] = await Promise.all([
          room.getClientState(playerId),
          room.getPlayerActions(playerId),
        ]);
        result = { clientState, actions };
        break;
      }

      default:
        throw new Error(`Unknown action: ${params.action}`);
    }

    const events = eventService.getPending();
    eventService.clear();

    const memoryMb = Math.round((Deno.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100;
    const executionTimeMs = Date.now() - startTime;

    const response: WorkerToMainMessage = {
      type: "executeResult",
      id,
      result: {
        success: true,
        result,
        events,
        stats: {
          executionTimeMs,
          memoryMb,
        },
      },
    };
    self.postMessage(response);
  } catch (error) {
    const errorResult: ExecuteResult["error"] = {
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    };
    const ext = error as { errorType?: string; details?: Record<string, unknown> };
    if (ext.errorType) {
      errorResult!.errorType = ext.errorType;
      errorResult!.details = ext.details;
    }
    const response: WorkerToMainMessage = {
      type: "executeResult",
      id,
      result: {
        success: false,
        error: errorResult,
        stats: {
          executionTimeMs: Date.now() - startTime,
          memoryMb: Math.round((Deno.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100,
        },
      },
    };
    self.postMessage(response);
  }
}

function handleServiceResponse(
  callId: string,
  result?: unknown,
  error?: { message: string; code?: number; data?: unknown },
): void {
  const pending = pendingServiceCalls.get(callId);
  if (!pending) {
    console.warn("[Worker] Received response for unknown service call:", callId);
    return;
  }

  pendingServiceCalls.delete(callId);

  if (error) {
    const err = new Error(error.message);
    // Propagate service error type from IPC
    const data = error.data as Record<string, unknown> | undefined;
    if (data && typeof data.errorType === "string") {
      (err as Error & { errorType?: string; details?: Record<string, unknown> }).errorType =
        data.errorType;
      (err as Error & { errorType?: string; details?: Record<string, unknown> }).details =
        data.details as Record<string, unknown> | undefined;
    }
    pending.reject(err);
  } else {
    pending.resolve(result);
  }
}

// ============================================================================
// Global Error Handlers
// ============================================================================

self.addEventListener("unhandledrejection", (event: PromiseRejectionEvent) => {
  console.error("[Worker] Unhandled rejection:", event.reason);
  event.preventDefault();
});

self.addEventListener("error", (event: ErrorEvent) => {
  console.error("[Worker] Uncaught error:", event.message);
  event.preventDefault();
});

// ============================================================================
// Main Message Handler
// ============================================================================

self.onmessage = async (e: MessageEvent<MainToWorkerMessage>) => {
  try {
    const message = e.data;

    switch (message.type) {
      case "loadBundle":
        await handleLoadBundle(message.id, message.bundlePath);
        break;

      case "execute":
        await handleExecute(message.id, message.params);
        break;

      case "serviceResponse":
        handleServiceResponse(message.callId, message.result, message.error);
        break;

      case "terminate":
        self.close();
        break;

      default:
        console.warn("[Worker] Unknown message type:", (message as { type: string }).type);
    }
  } catch (error) {
    console.error("[Worker] Unhandled error in message handler:", error);
  }
};

// Signal that worker is ready
const readyMessage: WorkerToMainMessage = { type: "ready" };
self.postMessage(readyMessage);
