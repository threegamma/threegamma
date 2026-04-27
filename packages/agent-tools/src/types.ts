import type { LoomGameContentRepository } from "@fifth-door/db/repositories";
import type { GameAction, GameManifest, Player } from "@fifth-door/loom";
import type { GameObservation } from "@fifth-door/loom/runtime/DenoTestGameRunner";
import type { LoomSearchService } from "@fifth-door/loom/search";
import type { SandboxHandle } from "@fifth-door/sandbox";
import type { ChannelEvent } from "@fifth-door/schemas";
import type { PendingAssetTracker } from "./pending-assets";

export type { GameObservation };

/** Callbacks the agent uses to emit events and persist tool calls */
export interface AgentCallbacks {
  onEvent: (event: ChannelEvent) => Promise<void>;
  onToolMessage: (toolName: string, input: unknown) => Promise<number>;
  onToolResult: (messageId: number, output: unknown) => Promise<void>;
}

/** Image data for vision-enabled tool results */
export interface ToolResultImage {
  base64: string;
  mediaType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
}

/** Token usage from an LLM call */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCachedTokens?: number;
  promptCacheCreationTokens?: number;
  modelKey?: string;
}

/** Result from tool execution */
export interface ToolResult {
  success: boolean;
  message: string;
  data?: unknown;
  /** For writeFile/editFile: triggers file_change event emission */
  diff?: string;
  /** Optional image for vision-enabled tool results */
  image?: ToolResultImage;
  /** Token usage from tools that make LLM calls */
  usage?: TokenUsage;
  /** For game testing tools: triggers game_test_* event emission */
  gameTestEvent?: ChannelEvent;
  /** For match config tools: triggers setup_match_parameters event emission */
  matchConfigEvent?: ChannelEvent;
  /** For cover art tools: triggers cover_art_generated event emission */
  coverArtEvent?: ChannelEvent;
  /** For question tools: triggers questions event emission */
  questionsEvent?: ChannelEvent;
  /** For asset generation tools: triggers asset_generated event emission */
  assetGeneratedEvent?: ChannelEvent;
  /** For card set generation: triggers multiple asset_generated events */
  assetGeneratedEvents?: ChannelEvent[];
  /** For style reference tools: triggers style_reference_updated event emission */
  styleReferenceEvent?: ChannelEvent;
}

/** Snapshot data returned from the frontend */
export interface SnapshotData {
  screenshot: string;
  gameState: Record<string, unknown>;
  viewingPlayer: number;
  timestamp: string;
}

/** Parameters for reporting a capability gap */
export interface CapabilityGapReport {
  lastUserMessage: string;
  requestSummary: string;
  decision: "declined" | "close_enough";
  gapType: "platform" | "component" | "service" | "other";
  gapDescription: string;
  suggestedAdditions?: string;
  alternativeOffered?: string;
}

/** Message in conversation history (used by capability gap tool) */
export interface AgentMessage {
  role: "user" | "assistant" | "system" | "attachment";
  content: string;
}

/** Content data for game testing */
export interface ContentData {
  rows: Array<{ contentType: string; key: string | null; data: unknown }>;
}

/**
 * Interface for game test runners.
 * Decouples game testing from the specific runtime implementation
 * (DenoTestGameRunner, etc.).
 */
export interface GameRunner {
  createSession(
    gameFiles: Record<string, string>,
    players: Player[],
    options?: { contentData?: ContentData; sessionId?: string },
  ): Promise<{ sessionId: string; observation: GameObservation }>;
  hasSession(sessionId: string): Promise<boolean>;
  observe(sessionId: string, playerId: number): Promise<GameObservation>;
  takeAction(sessionId: string, playerId: number, action: GameAction): Promise<GameObservation>;
  getHistory(sessionId: string): Promise<{ currentTurn: number; turns: unknown[] }>;
  rewindToTurn(sessionId: string, turn: number): Promise<void>;
  getPlayers(sessionId: string): Promise<Player[]>;
  setState(sessionId: string, state: Record<string, unknown>): Promise<void>;
  setPhaseStack(sessionId: string, phases: string[]): Promise<void>;
  queueRandom(
    sessionId: string,
    opts: {
      shuffleResult?: unknown[];
      randomIntResult?: number;
      randomChoiceResult?: unknown;
      coinFlipResult?: boolean;
    },
  ): Promise<void>;
  compile(gameFiles: Record<string, string>): Promise<{
    success: boolean;
    error?: string;
    manifest?: GameManifest;
  }>;
  setTestDate(sessionId: string, date: string): Promise<void>;
  destroyAll(): void;
}

/** Result of a sandbox replacement */
export interface ReplaceSandboxResult {
  sandbox: SandboxHandle;
  depsHealthy: boolean;
}

/**
 * Thrown by tool handlers to signal an unrecoverable infrastructure error.
 * wrapHandler catches these, records a tool result for observability,
 * and aborts the current agent turn immediately via ctx.abortTurn.
 */
export class FatalToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FatalToolError";
  }
}

/**
 * Thrown when sandbox template dependencies are stale and need rebuilding.
 * wrapHandler catches these and aborts the current agent turn.
 */
export class StaleDependenciesError extends Error {
  constructor(commandName: "typecheck" | "lint") {
    super(
      `Sandbox template has stale dependencies required for ${commandName}. ` +
        "Rebuilt the E2B template for @fifth-door/sandbox and recreated the sandbox.",
    );
    this.name = "StaleDependenciesError";
  }
}

/** Context for tool execution. */
export interface ToolContext {
  sandbox: SandboxHandle;
  gameId: number | null;
  gameSlug: string | null;
  conversationId: number;
  messages: AgentMessage[];
  /** Game runner for testing (lazily created from denoPool or provided directly) */
  gameRunner?: GameRunner;
  /** Semantic search service */
  loomSearchService?: LoomSearchService;
  /** Search exclusion patterns (for holdout evals) */
  searchExcludePatterns?: string[];
  /** Game content repository */
  loomGameContentRepository?: LoomGameContentRepository;
  /** Callback to request a snapshot from the frontend */
  requestSnapshot?: () => Promise<SnapshotData | null>;
  /** Callback to report a capability gap to the team */
  reportCapabilityGap?: (report: CapabilityGapReport) => Promise<void>;
  /** Callback to fetch the style reference image (base64) for the current game */
  getStyleReference?: () => Promise<string | null>;
  /** Callback to fetch persisted asset slugs for a game */
  getPersistedAssetSlugs?: (gameId: number) => Promise<Set<string>>;
  /** Callback to fetch an asset's image as base64 by slug */
  getAssetBase64?: (slug: string) => Promise<string | null>;
  /** Aborts the current agent turn immediately when called */
  abortTurn?: AbortController;
  /** Tracks background asset generation promises */
  pendingAssets?: PendingAssetTracker;
  /** When true, assets are generated declaritively, not by agent tool-call.
   * markBuilt will not be blocked on external asset failures. */
  externalAssetGeneration?: boolean;
  /** Called when spec is generated during startBuilding */
  onSpecGenerated: (spec: string) => void;
  /** When true, startBuilding skips spec generation (spec already provided externally) */
  skipSpecGeneration?: boolean;
  /** Verify prebuilt sandbox dependencies before running tsc/eslint */
  assertDependencies?: (commandName: "typecheck" | "lint") => Promise<void>;
  /** Generate a game spec from conversation messages */
  generateSpec?: (input: {
    messages: Array<{ role: "user" | "assistant"; content: string }>;
  }) => Promise<string>;
}
