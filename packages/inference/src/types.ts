import type { Span } from "braintrust";
import type { Model } from "./models";

/** Image data for vision-enabled tool results */
export interface ToolResultImage {
  /** Base64-encoded image data (without data: prefix) */
  base64: string;
  /** MIME type of the image */
  mediaType: "image/png" | "image/jpeg" | "image/gif" | "image/webp";
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  reasoning?: string; // For assistant messages with reasoning
  signature?: string; // For thinking blocks
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }>;
  tool_call_id?: string;
  cached?: boolean;
  /** Images for multimodal messages (vision). Used on user messages and tool results. */
  images?: ToolResultImage[];
}

// Safe conversation message types that prevent orphaned tool blocks
export type ConversationMessage =
  | { type: "system"; content: string; cached?: boolean }
  | { type: "user"; content: string }
  | { type: "assistant_only"; content: string; reasoning?: string; signature?: string }
  | {
      type: "assistant_with_tools";
      content: string;
      reasoning?: string;
      signature?: string;
      toolCalls: Array<{ id: string; name: string; args: string }>;
      toolResults: Array<{ id: string; content: string; image?: ToolResultImage }>;
      transient?: boolean; // Mark for removal from context
    };

// Simple tool definition
export interface Tool {
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  retryAllErrors?: boolean;
  /**
   * Whether to retry on network/timeout errors even when retryAllErrors is false.
   * Useful for long-running LLM responses that might timeout.
   * @default true
   */
  retryNetworkErrors?: boolean;
  /**
   * Enable automatic failover to alternative LLM providers on rate limits or provider failures.
   * @default true
   */
  enableProviderFailover?: boolean;
  /**
   * Custom fallback models to use instead of the default tier-based fallback chain.
   * Models will be tried in order until one succeeds.
   */
  fallbackModels?: Model[];
  /**
   * Callback invoked when switching from one provider/model to another.
   */
  onProviderSwitch?: (fromModel: Model, toModel: Model, reason: string) => void;
  onRetryAttempt?: (
    attempt: number,
    maxRetries: number,
    delay: number,
    error: unknown,
  ) => Promise<void>;
}

export interface ToolChoice {
  type: "auto" | "any" | "tool";
  name?: string;
}

export type ThinkingEffort = "low" | "medium" | "high";

export interface ThinkingConfig {
  /** Force a specific thinking type. If unset, determined by model capability. */
  type?: "adaptive" | "budget";
  effort?: ThinkingEffort;
  /** Explicit thinking token budget (only used for budget-style thinking) */
  budget?: number;
}

/** Normalized thinking config resolved from boolean | ThinkingConfig */
export function resolveThinkingConfig(
  thinking: boolean | ThinkingConfig | undefined,
): ThinkingConfig | undefined {
  if (!thinking) return undefined;
  if (thinking === true) return { effort: "high" };
  return thinking;
}

export interface ProviderRouting {
  order?: string[];
  sort?: "price" | "throughput" | "latency";
  allow_fallbacks?: boolean;
}

/** Server-side context management configuration (Anthropic beta) */
export interface ContextManagementConfig {
  edits: ContextManagementEdit[];
}

/**
 * A context management edit strategy.
 * Uses a discriminated union on `type`. The SDK types only cover tool clearing;
 * thinking clearing and compaction are typed loosely until the SDK catches up.
 */
export type ContextManagementEdit =
  | ClearToolUsesEdit
  | ClearThinkingEdit
  | { type: string; [key: string]: unknown };

export interface ClearToolUsesEdit {
  type: "clear_tool_uses_20250919";
  trigger?: { type: "input_tokens"; value: number } | { type: "tool_uses"; value: number };
  keep?: { type: "tool_uses"; value: number };
  clear_at_least?: { type: "input_tokens"; value: number };
  exclude_tools?: string[];
  clear_tool_inputs?: boolean | string[];
}

export interface ClearThinkingEdit {
  type: "clear_thinking_20251015";
  keep?: { type: "thinking_turns"; value: number } | "all";
}

/** Reasoning effort for OpenRouter reasoning models (gpt-oss, o1, etc.) */
export type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh";

export interface CompletionParams {
  messages: ChatMessage[] | ConversationMessage[];
  model?: Model;
  temperature?: number;
  maxTokens?: number;
  tools?: Tool[];
  tool_choice?: ToolChoice;
  thinking?: boolean | ThinkingConfig;
  reasoningEffort?: ReasoningEffort;
  retry?: RetryOptions;
  provider?: ProviderRouting;
  /** Server-side context management (Anthropic beta). Enables automatic tool result clearing, thinking clearing, etc. */
  contextManagement?: ContextManagementConfig;
  /** Parent span for Braintrust tracing - LLM calls will nest under this */
  parentSpan?: Span;
  /** AbortSignal to cancel the streaming request */
  signal?: AbortSignal;
  /** JSON Schema for structured output (Gemini only). When provided, the model will output valid JSON matching this schema. */
  responseSchema?: Record<string, unknown>;
}

/** Token usage statistics from an LLM call */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCachedTokens?: number;
  promptCacheCreationTokens?: number;
}

export interface ModelInfo {
  selected: Model;
  used?: Model;
}

export interface CompletionResponse {
  message: ChatMessage;
  usage?: TokenUsage;
  /**
   * Metadata about provider failover (if it occurred)
   */
  providerMetadata?: {
    requestedModel: Model;
    usedModel: Model;
    hadFailover: boolean;
    attemptedProviders: string[];
  };
}

export interface EmbeddingParams {
  input: string | string[];
  model?: string;
  dimensions?: number;
}

export interface EmbeddingResponse {
  data: Array<{
    embedding: number[];
    index: number;
  }>;
  usage?: {
    promptTokens: number;
    totalTokens: number;
  };
}

// Re-export Model type (will be defined in models.ts)
export type { Model } from "./models";
