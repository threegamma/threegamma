import { z } from "zod";
import type { BuildStage, GameStatus } from "./games";

/**
 * Generic event type for pub/sub channels.
 * This is the canonical format used across the system.
 */
export interface ChannelEvent {
  type: string;
  data?: Record<string, unknown>;
  timestamp: string;
}

/** Mirrors the SDK's GameAction interface for use in event payloads. Redefined here to avoid dependncy on SDK */
export interface GameAction {
  name: string;
  data?: unknown;
}

/** Game state observation from an agent test session. */
export interface AgentTestObservation {
  state: Record<string, unknown>;
  /** Per-viewer projected state for React clients (when the runner provides it). */
  clientState?: Record<string, unknown>;
  /** Serialized available actions for the observing player (UI affordances). */
  actions?: unknown[];
  phase: string;
  complete: boolean;
  results?: unknown[];
  events?: Array<{ type: string; data?: Record<string, unknown> }>;
}

/** Player info within an agent test session. */
export interface AgentTestPlayer {
  id: number;
  username: string;
}

/** Tool input/output data — shape varies per tool. */
export type ToolData = Record<string, unknown> | null | undefined;

/** Zod schema for tool_start event data. streamMessageId correlates tool_start with tool_result in the SSE stream. */
export const TOOL_START_EVENT_DATA_SCHEMA = z.object({
  name: z.string(),
  userMessage: z.string().optional(),
  input: z.record(z.string(), z.unknown()).nullish(),
  streamMessageId: z.number(),
});

/** Zod schema for tool_result event data. streamMessageId for frontend matching, messageId is DB primary key. */
export const TOOL_RESULT_EVENT_DATA_SCHEMA = z.object({
  name: z.string(),
  result: z.record(z.string(), z.unknown()).nullish(),
  success: z.boolean(),
  streamMessageId: z.number(),
  messageId: z.number(),
});

export type ToolStartEventData = z.infer<typeof TOOL_START_EVENT_DATA_SCHEMA>;
export type ToolResultEventData = z.infer<typeof TOOL_RESULT_EVENT_DATA_SCHEMA>;

export const IMAGE_GENERATION_USAGE_SCHEMA = z.object({
  modelKey: z.string(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  totalTokens: z.number(),
  cost: z.number().optional(),
});

export const COVER_ART_GENERATED_EVENT_DATA_SCHEMA = z.object({
  base64: z.string(),
  mediaType: z.string().optional(),
  chromeColor: z.string().optional(),
  usage: z.array(IMAGE_GENERATION_USAGE_SCHEMA).optional(),
});

export const QUESTION_OPTION_SCHEMA = z.object({
  text: z.string(),
  recommended: z.boolean().optional(),
});

export const QUESTION_SCHEMA = z.object({
  question: z.string(),
  options: z.array(QUESTION_OPTION_SCHEMA),
});

export const QUESTIONS_EVENT_DATA_SCHEMA = z.object({
  questions: z.array(QUESTION_SCHEMA),
});

export const QUESTIONS_DATA_SCHEMA = z.object({
  questions: z.array(QUESTION_SCHEMA),
  answers: z.array(z.string()),
});

export type QuestionOption = z.infer<typeof QUESTION_OPTION_SCHEMA>;
export type Question = z.infer<typeof QUESTION_SCHEMA>;
export type QuestionsEventData = z.infer<typeof QUESTIONS_EVENT_DATA_SCHEMA>;
export type QuestionsData = z.infer<typeof QUESTIONS_DATA_SCHEMA>;

export const ASSET_GENERATED_EVENT_DATA_SCHEMA = z.object({
  base64: z.string(),
  mediaType: z.string().optional(),
  slug: z.string(),
  category: z.enum(["in_game", "sticker"]),
  transparent: z.boolean().optional(),
  usage: z.array(IMAGE_GENERATION_USAGE_SCHEMA).optional(),
});

export const STYLE_REFERENCE_UPDATED_EVENT_DATA_SCHEMA = z.object({
  base64: z.string().optional(),
  mediaType: z.string().optional(),
  clear: z.boolean().optional(),
});
/**
 * Typed events emitted by the Loom agent over the agent-session SSE channel.
 * Each variant narrows `data` for a specific event type.
 */
export type AgentSessionEvent =
  | { type: "text"; data: { content: string }; timestamp: string }
  | { type: "thinking"; data?: Record<string, unknown>; timestamp: string }
  | { type: "tool_use_start"; data?: Record<string, unknown>; timestamp: string }
  | {
      type: "tool_start";
      data: ToolStartEventData;
      timestamp: string;
    }
  | {
      type: "tool_result";
      data: ToolResultEventData;
      timestamp: string;
    }
  | { type: "game_created"; data: { gameId: number; slug?: string }; timestamp: string }
  | { type: "error"; data: { message: string }; timestamp: string }
  | {
      type: "game_test_start";
      data: {
        sessionId: string;
        players: AgentTestPlayer[];
        observation: AgentTestObservation;
      };
      timestamp: string;
    }
  | {
      type: "game_test_action";
      data: {
        playerId: number;
        action: GameAction;
        observation: AgentTestObservation;
      };
      timestamp: string;
    }
  | {
      type: "game_test_observe";
      data: {
        sessionId: string;
        playerId: number;
        observation: AgentTestObservation;
      };
      timestamp: string;
    }
  | {
      type: "game_test_state_set";
      data: { sessionId: string; observation: AgentTestObservation };
      timestamp: string;
    }
  | {
      type: "game_test_rewind";
      data: { turn: number; observation: AgentTestObservation };
      timestamp: string;
    }
  | { type: "build_status"; data: { status: GameStatus }; timestamp: string }
  | { type: "build_stage"; data: { stage: BuildStage }; timestamp: string }
  | {
      type: "setup_match_parameters";
      data: { targetDate?: string; playerCount?: number };
      timestamp: string;
    }
  | { type: "done"; data?: Record<string, unknown>; timestamp: string }
  | {
      type: "game_ready";
      data: { gameId: number; gameSlug?: string; gameTitle?: string };
      timestamp: string;
    }
  | { type: "cover_art_saved"; data: { coverImageUrl: string }; timestamp: string }
  | {
      type: "file_change";
      data: { path: string; diff: string; content: string };
      timestamp: string;
    }
  | {
      type: "session_loaded" | "message_stored" | "retry_started" | "connected";
      data?: Record<string, unknown>;
      timestamp: string;
    }
  | {
      type: "questions";
      data: QuestionsEventData;
      timestamp: string;
    }
  | {
      type: "asset_generated";
      data: z.infer<typeof ASSET_GENERATED_EVENT_DATA_SCHEMA>;
      timestamp: string;
    }
  | { type: "build_started"; data: { acknowledgment: string; isEdit?: boolean }; timestamp: string }
  | {
      type: "build_complete";
      data: { userSummary: string; gameSlug?: string; gameTitle?: string };
      timestamp: string;
    }
  | {
      type: "assets_updated";
      data: { assets: Record<string, string> };
      timestamp: string;
    };

const STANDARD_CHANNEL_SPEC_SCHEMA = z.object({
  type: z.enum(["match", "match-player", "lobby", "game"]),
  id: z.number(),
  playerSlot: z.number().optional(),
});

const AGENT_SESSION_CHANNEL_SPEC_SCHEMA = z.object({
  type: z.literal("agent-session"),
  id: z.string(),
});

// Channel specification for unified SSE subscriptions
export const CHANNEL_SPEC_SCHEMA = z.union([
  STANDARD_CHANNEL_SPEC_SCHEMA,
  AGENT_SESSION_CHANNEL_SPEC_SCHEMA,
]);

// Input schema for unified SSE subscription endpoint
export const UNIFIED_SSE_INPUT_SCHEMA = z.object({
  channels: z.array(CHANNEL_SPEC_SCHEMA),
  resumeFrom: z.record(z.string(), z.string()).optional(),
});

// Event schema returned from unified SSE endpoint
export const UNIFIED_SSE_EVENT_SCHEMA = z.object({
  channel: z.string(),
  type: z.string(),
  data: z.record(z.string(), z.unknown()).optional(),
  timestamp: z.string(),
  eventId: z.string().optional(),
});

export type ChannelSpec = z.infer<typeof CHANNEL_SPEC_SCHEMA>;
export type UnifiedSSEInput = z.infer<typeof UNIFIED_SSE_INPUT_SCHEMA>;
export type UnifiedSSEEvent = z.infer<typeof UNIFIED_SSE_EVENT_SCHEMA>;

// Convert a channel spec to its Redis channel name
export function channelSpecToRedisChannel(spec: ChannelSpec): string {
  switch (spec.type) {
    case "match":
      return `match:${spec.id}`;
    case "match-player":
      if (!spec.playerSlot) {
        throw new Error("playerSlot is required for match-player channel");
      }
      return `match:${spec.id}:player:${spec.playerSlot}`;
    case "lobby":
      return `lobby:${spec.id}`;
    case "game":
      return `game:${spec.id}`;
    case "agent-session":
      return `agent:session:${spec.id}`;
  }
}

// Convert a channel spec to a string key for client-side tracking
export function channelSpecToKey(spec: ChannelSpec): string {
  if (spec.type === "match-player") {
    return `${spec.type}:${spec.id}:${spec.playerSlot}`;
  }
  return `${spec.type}:${spec.id}`;
}
