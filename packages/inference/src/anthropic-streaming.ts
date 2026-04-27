import type { MessageStream } from "@anthropic-ai/sdk/lib/MessageStream";
import { logger } from "@fifth-door/logger";
import { anthropic } from "./clients";
import { MODELS } from "./models";
import { getRequestOptions } from "./request-options";
import { retry } from "./retry";
import { buildAnthropicThinkingParams } from "./thinking";
import type { ChatMessage, CompletionParams, ModelInfo, TokenUsage } from "./types";
import { resolveThinkingConfig } from "./types";
import { convertToAnthropicMessages, convertToAnthropicTools, extractSystemBlocks } from "./utils";

export interface StreamChunk {
  type: "text" | "tool_use" | "tool_use_start" | "thinking" | "error" | "end";
  content?: string;
  toolName?: string;
  toolId?: string;
  toolInput?: unknown;
  thinking?: string;
  signature?: string;
  error?: string;
  usage?: TokenUsage;
  model?: ModelInfo;
  stopReason?: string;
}

const DEFAULT_MAX_TOKENS = 16000;

// Anthropic streaming completion
// LLM call tracing is handled automatically by wrapAnthropic in clients.ts.
// Agent-level tracing (turns, tools, run lifecycle) is managed in the agent layer.
export async function* anthropicStreamingCompletion(
  params: CompletionParams & { messages: ChatMessage[] },
): AsyncGenerator<StreamChunk> {
  const {
    messages,
    model = MODELS.CLAUDE_4_5_SONNET,
    temperature = 0.3,
    maxTokens = DEFAULT_MAX_TOKENS,
    tools,
    thinking,
    contextManagement,
    signal,
  } = params;

  const systemBlocks = extractSystemBlocks(messages);
  const anthropicMessages = convertToAnthropicMessages(messages);
  const anthropicTools = convertToAnthropicTools(tools);

  const thinkingConfig = resolveThinkingConfig(thinking);

  let stream: MessageStream;
  try {
    const retryResult = await retry(
      async (streamModel) => {
        const thinkingParams = buildAnthropicThinkingParams(streamModel, thinkingConfig, maxTokens);
        const requestParams = {
          model: streamModel,
          messages: anthropicMessages,
          ...(systemBlocks && { system: systemBlocks }),
          temperature: thinkingConfig ? 1 : temperature,
          max_tokens: thinkingParams.maxTokens,
          ...(anthropicTools && { tools: anthropicTools }),
          ...thinkingParams.apiParams,
          ...(contextManagement && {
            context_management: contextManagement,
          }),
        };
        logger.info("Anthropic stream request", {
          model: streamModel,
          max_tokens: requestParams.max_tokens,
          temperature: requestParams.temperature,
          thinking: thinkingParams.apiParams.thinking,
          hasTools: !!anthropicTools,
          messageCount: anthropicMessages.length,
          contextManagement: !!contextManagement,
        });
        const requestOptions = getRequestOptions(streamModel, {
          contextManagement: !!contextManagement,
        });
        return anthropic.messages.stream(requestParams, requestOptions);
      },
      model,
      params.retry || {},
    );
    stream = retryResult.result as MessageStream;
  } catch (error) {
    const errObj = error as { status?: number; type?: string; message?: string; headers?: unknown };
    logger.error("Stream creation failed", {
      message: errObj.message,
      status: errObj.status,
      type: errObj.type,
      model,
    });
    yield {
      type: "error",
      error: error instanceof Error ? error.message : "Stream creation failed",
    };
    return;
  }

  // Wire up abort signal to cancel the stream
  const messageStream = stream as MessageStream;
  if (signal) {
    signal.addEventListener(
      "abort",
      () => {
        messageStream.abort();
      },
      { once: true },
    );
  }

  let currentToolId: string | undefined;
  let currentToolName: string | undefined;
  let accumulatedToolInput = "";
  let accumulatedThinking = "";
  let thinkingSignature: string | undefined;
  let inputTokens = 0;
  let cacheReadTokens = 0;
  let cacheCreationTokens = 0;

  // Periodic thinking heartbeat so clients know the model is still working
  let lastThinkingYieldTime = 0;
  const THINKING_YIELD_INTERVAL_MS = 5_000;

  try {
    for await (const chunk of stream) {
      if (chunk.type === "message_start") {
        // Anthropic sends input token counts in message_start
        if (chunk.message?.usage) {
          inputTokens = chunk.message.usage.input_tokens ?? 0;
          cacheReadTokens = chunk.message.usage.cache_read_input_tokens ?? 0;
          cacheCreationTokens = chunk.message.usage.cache_creation_input_tokens ?? 0;
        }
      } else if (chunk.type === "content_block_start") {
        const block = chunk.content_block;
        if (block.type === "tool_use") {
          currentToolId = block.id;
          currentToolName = block.name;
          accumulatedToolInput = "";
          yield {
            type: "tool_use_start",
            toolName: block.name,
            toolId: block.id,
          };
        } else if (block.type === "thinking") {
          accumulatedThinking = "";
          thinkingSignature = undefined;
        }
      } else if (chunk.type === "content_block_delta") {
        const delta = chunk.delta;
        if (delta.type === "text_delta") {
          yield {
            type: "text",
            content: delta.text,
          };
        } else if (delta.type === "input_json_delta") {
          accumulatedToolInput += delta.partial_json;
        } else if (delta.type === "thinking_delta") {
          accumulatedThinking += delta.thinking;
          // Yield periodic heartbeats so clients know thinking is in progress
          const now = Date.now();
          if (now - lastThinkingYieldTime >= THINKING_YIELD_INTERVAL_MS) {
            lastThinkingYieldTime = now;
            yield {
              type: "thinking",
              thinking: `[thinking in progress — ${accumulatedThinking.length} chars so far]`,
            };
          }
        } else if (delta.type === "signature_delta") {
          thinkingSignature = delta.signature;
        }
      } else if (chunk.type === "content_block_stop") {
        if (currentToolName && currentToolId) {
          try {
            const toolInput = JSON.parse(accumulatedToolInput);
            yield {
              type: "tool_use",
              toolName: currentToolName,
              toolId: currentToolId,
              toolInput,
            };
          } catch (error) {
            logger.error("Failed to parse tool input:", error);
            yield {
              type: "error",
              error: `Failed to parse tool input for ${currentToolName}: ${error}`,
            };
          }
          currentToolId = undefined;
          currentToolName = undefined;
          accumulatedToolInput = "";
        }
        if (accumulatedThinking) {
          yield {
            type: "thinking",
            thinking: accumulatedThinking,
            signature: thinkingSignature,
          };
          accumulatedThinking = "";
          thinkingSignature = undefined;
        }
      } else if (chunk.type === "message_delta") {
        // Anthropic sends output token count and stop_reason in message_delta
        const delta = chunk.delta as { stop_reason?: string };
        const contextMgmt = (chunk as { context_management?: unknown }).context_management;
        if (contextMgmt) {
          logger.info("Context management applied", { contextManagement: contextMgmt });
        }
        if (chunk.usage) {
          const outputTokens = chunk.usage.output_tokens ?? 0;
          yield {
            type: "end",
            usage: {
              promptTokens: inputTokens,
              completionTokens: outputTokens,
              totalTokens: inputTokens + outputTokens,
              ...(cacheReadTokens > 0 && { promptCachedTokens: cacheReadTokens }),
              ...(cacheCreationTokens > 0 && { promptCacheCreationTokens: cacheCreationTokens }),
            },
            ...(delta.stop_reason && { stopReason: delta.stop_reason }),
          };
        }
      }
    }
  } catch (error) {
    // Handle abort gracefully - not an error condition
    if (signal?.aborted) {
      logger.info("Stream aborted by user");
      return;
    }

    // Handle mid-stream errors — log all available fields for diagnosis
    const streamErr = error as {
      status?: number;
      type?: string;
      message?: string;
      name?: string;
      cause?: unknown;
      error?: { type?: string; message?: string };
      headers?: Record<string, string>;
    };
    logger.error("Stream interrupted", {
      message: streamErr.message,
      name: streamErr.name,
      status: streamErr.status ?? "none",
      type: streamErr.type ?? "none",
      cause:
        streamErr.cause instanceof Error
          ? {
              message: streamErr.cause.message,
              name: streamErr.cause.name,
              code: (streamErr.cause as NodeJS.ErrnoException).code,
            }
          : (streamErr.cause ?? "none"),
      errorBody: streamErr.error ?? "none",
      model,
    });

    // Re-throw connection and server errors so the failover layer can retry
    // with a different provider. Only yield-as-chunk for non-retryable errors.
    const isFailoverWorthy =
      !streamErr.status ||
      streamErr.status === 429 ||
      streamErr.status === 500 ||
      streamErr.status === 502 ||
      streamErr.status === 503 ||
      streamErr.status === 504 ||
      streamErr.status === 529;

    if (isFailoverWorthy) {
      throw error;
    }

    yield {
      type: "error",
      error: error instanceof Error ? error.message : "Stream interrupted",
    };
  }
}
