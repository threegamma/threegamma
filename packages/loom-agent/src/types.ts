import type {
  CapabilityGapReport,
  GameRunner,
  ReplaceSandboxResult,
  SnapshotData,
  ToolName,
} from "@fifth-door/agent-tools";
import type { LoomGameContentRepository } from "@fifth-door/db/repositories";
import type { LoomAgentEffort, LoomAgentModelKey } from "@fifth-door/loom";
import type { LoomSearchService } from "@fifth-door/loom/search";
import type { SandboxHandle } from "@fifth-door/sandbox";
import type { ChannelEvent } from "@fifth-door/schemas";
import type { LoomAgent } from "./agent";

/** Message in conversation history (DB format) */
export interface DBMessage {
  role: "user" | "assistant" | "system" | "attachment";
  content: string;
  timestamp?: Date;
  thinking?: string;
  thinkingSignature?: string;
  toolCalls?: Array<{ id: string; name: string; input: Record<string, unknown> }>;
  toolResults?: Array<{
    id: string;
    content: string;
    image?: { base64: string; mediaType: string };
  }>;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    promptCachedTokens?: number;
    promptCacheCreationTokens?: number;
    modelKey?: string;
  };
  toolUsage?: Array<{
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    modelKey?: string;
  }>;
  imageUrls?: string[];
}

/** Context for remix sessions */
export interface RemixContext {
  baseGameName: string;
}

/**
 * Serializable PM conversation message for persistence across turns.
 * Uses camelCase field names because Kysely's CamelCasePlugin transforms
 * JSONB keys on the round-trip through Postgres.
 */
export interface PMHistoryMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCalls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
  toolCallId?: string;
}

/** Agent session state */
export interface AgentSession {
  conversationId: number;
  gameId: number | null;
  gameSlug: string | null;
  sandbox: SandboxHandle;
  messages: DBMessage[];
  gameFiles: Record<string, string>;
  rulebook: string | null;
  userId: string;
  devMode: boolean;
  spec: string | null;
  /** PM agent's conversation history, persisted across turns. */
  pmHistory?: PMHistoryMessage[];
  remixContext?: RemixContext;
  gameRunner?: GameRunner;
  loomGameContentRepository?: LoomGameContentRepository;
  loomSearchService?: LoomSearchService;
  searchExcludePatterns?: string[];
  requestSnapshot?: () => Promise<SnapshotData | null>;
  reportCapabilityGap?: (report: CapabilityGapReport) => Promise<void>;
  getStyleReference?: () => Promise<string | null>;
  /** Callback to fetch persisted asset slugs from the database */
  getPersistedAssetSlugs?: (gameId: number) => Promise<Set<string>>;
  /** Callback to fetch an asset's image as base64 by slug */
  getAssetBase64?: (slug: string) => Promise<string | null>;
  /** Callback to replace the sandbox with a fresh one, preserving game files */
  replaceSandbox?: (gameFiles: Record<string, string>) => Promise<ReplaceSandboxResult>;
}

/** Base options shared by all agent execution modes */
interface BaseRunAgentOptions {
  session: AgentSession;
  signal?: AbortSignal;
  /** Run each model turn via an external workflow step runner (e.g. Inngest step.ai.wrap). */
  runTurn?: <T>(turnNumber: number, fn: () => Promise<T>) => Promise<T>;
  /** Emit event to Redis for frontend streaming */
  onEvent: (event: ChannelEvent) => Promise<void>;
  /** Persist tool call to DB, returns messageId */
  onToolMessage: (toolName: string, input: unknown) => Promise<number>;
  /** Update tool message with output */
  onToolResult: (messageId: number, output: unknown) => Promise<void>;
}

/**
 * Options for running the agent.
 * Either provide a custom agent implementation OR provide config to create the default agent.
 */
export type RunAgentOptions = BaseRunAgentOptions &
  (
    | {
        /** Custom agent implementation */
        agent: LoomAgent;
      }
    | {
        /** Model to use for the AI agent */
        modelKey?: LoomAgentModelKey;
        /** Effort level for the AI agent */
        effort?: LoomAgentEffort;
        /** Disable extended thinking for the AI agent */
        disableThinking?: boolean;
        /** Tools to inject (omit for default tools) */
        tools?: readonly ToolName[];
      }
  );

/** Result from running the agent */
export interface AgentResult {
  text: string;
  steps: unknown[];
  usage: Record<string, unknown>;
  fatalError?: string;
  needsSandboxReplacement?: boolean;
}
