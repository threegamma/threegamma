import { logger } from "@fifth-door/logger";
import type OpenAI from "openai";
import type { StreamChunk } from "./anthropic-streaming";
import type { Model } from "./models";
import { retry } from "./retry";
import type { ChatMessage, CompletionParams } from "./types";

interface OpenAIStreamingClient {
  chat: {
    completions: {
      create: (params: {
        model: string;
        messages: OpenAI.ChatCompletionMessageParam[];
        temperature?: number;
        max_tokens?: number;
        tools?: Array<{
          type: "function";
          function: {
            name: string;
            description?: string;
            parameters?: Record<string, unknown>;
          };
        }>;
        stream: true;
      }) => Promise<AsyncIterable<OpenAI.ChatCompletionChunk>>;
    };
  };
}

// OpenAI-style streaming completion (for Groq and OpenRouter)
// LLM call tracing is handled automatically by wrapOpenAI in clients.ts.
// Agent-level tracing (turns, tools, run lifecycle) is managed in the agent layer.
export async function* openaiStreamingCompletion(
  params: CompletionParams & { messages: ChatMessage[] },
  client: OpenAIStreamingClient,
  originalModel: Model,
): AsyncGenerator<StreamChunk> {
  const { messages, temperature = 0.3, maxTokens = 8192, tools, signal } = params;

  // Convert tools to OpenAI format
  const openaiTools = tools?.map((tool) => ({
    type: "function" as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));

  // Clean messages - remove unsupported properties like 'cached'
  const cleanedMessages = messages.map((msg) => {
    const msgWithPossibleCached = msg as typeof msg & { cached?: unknown };
    const { cached: _cached, ...cleanMsg } = msgWithPossibleCached;
    return cleanMsg;
  }) as OpenAI.ChatCompletionMessageParam[];

  // Track state for tool calls
  const toolCallsMap = new Map<
    number,
    {
      id: string;
      name: string;
      arguments: string;
    }
  >();

  let finishReason: string | null = null;

  let stream: AsyncIterable<OpenAI.ChatCompletionChunk>;
  try {
    const retryResult = await retry(
      async (streamModel) =>
        client.chat.completions.create({
          model: streamModel,
          messages: cleanedMessages,
          temperature,
          max_tokens: maxTokens,
          ...(openaiTools && { tools: openaiTools }),
          stream: true,
        }),
      originalModel,
      params.retry || {},
    );
    stream = retryResult.result;
  } catch (error) {
    logger.error("Stream creation failed:", error);
    yield {
      type: "error",
      error: error instanceof Error ? error.message : "Stream creation failed",
    };
    return;
  }

  try {
    // Wire up abort signal
    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          // OpenAI SDK streams don't have explicit abort, but the signal will
          // cause the async iterator to stop naturally
        },
        { once: true },
      );
    }

    for await (const chunk of stream) {
      // Check for abort
      if (signal?.aborted) {
        break;
      }

      const choice = chunk.choices[0];
      if (!choice) continue;

      const delta = choice.delta;

      // Handle text content
      if (delta.content) {
        yield {
          type: "text",
          content: delta.content,
        };
      }

      // Handle tool calls
      if (delta.tool_calls) {
        for (const toolCallDelta of delta.tool_calls) {
          const index = toolCallDelta.index;
          if (index === undefined) continue;

          if (!toolCallsMap.has(index)) {
            const toolName = toolCallDelta.function?.name || "";
            toolCallsMap.set(index, {
              id: toolCallDelta.id || "",
              name: toolName,
              arguments: toolCallDelta.function?.arguments || "",
            });
            if (toolName) {
              yield {
                type: "tool_use_start",
                toolName,
                toolId: toolCallDelta.id || "",
              };
            }
          } else {
            // Accumulate arguments for existing tool call
            const existing = toolCallsMap.get(index)!;
            if (toolCallDelta.function?.arguments) {
              existing.arguments += toolCallDelta.function.arguments;
            }
          }
        }
      }

      // Check if this chunk indicates completion
      // Finish reason can be: "stop", "length", "tool_calls", "content_filter"
      if (choice.finish_reason) {
        finishReason = choice.finish_reason;
        // If finish_reason is "tool_calls", we'll yield tool calls after the loop
        // Otherwise, break and yield end
        if (choice.finish_reason !== "tool_calls") {
          break;
        }
      }
    }

    // Yield tool calls if finish_reason was "tool_calls"
    if (finishReason === "tool_calls") {
      for (const [_index, toolCall] of toolCallsMap.entries()) {
        try {
          const toolInput = JSON.parse(toolCall.arguments);
          yield {
            type: "tool_use",
            toolName: toolCall.name,
            toolId: toolCall.id,
            toolInput,
          };
        } catch (error) {
          logger.error("Failed to parse tool input:", error);
          yield {
            type: "error",
            error: `Failed to parse tool input for ${toolCall.name}: ${error}`,
          };
        }
      }
    }

    // Yield end - OpenAI streaming API doesn't provide usage info
    // Some providers might include it in a final chunk, but it's not standard
    yield {
      type: "end",
    };
  } catch (error) {
    // Handle abort gracefully - not an error condition
    if (signal?.aborted) {
      logger.info("Stream aborted by user");
      return;
    }

    // Handle mid-stream errors
    logger.error("Stream interrupted:", error);
    yield {
      type: "error",
      error: error instanceof Error ? error.message : "Stream interrupted",
    };
  }
}
