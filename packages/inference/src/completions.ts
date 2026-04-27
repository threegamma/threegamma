import { logger } from "@fifth-door/logger";
import { anthropicCompletion } from "./anthropic";
import type { StreamChunk } from "./anthropic-streaming";
import { anthropicStreamingCompletion } from "./anthropic-streaming";
import { groq, openrouter } from "./clients";
import { geminiCompletion } from "./gemini";
import { groqCompletion } from "./groq";
import type { Model } from "./models";
import { isAnthropicModel, isGeminiModel, isGroqModel, MODELS } from "./models";
import { openaiCompletion } from "./openai";
import { openaiStreamingCompletion } from "./openai-streaming";
import { retry } from "./retry";
import type { CompletionParams, CompletionResponse } from "./types";
import { convertToOpenAIMessages, isConversationMessages } from "./utils";

/**
 * Internal function to route to the correct provider completion function
 */
async function executeCompletion(
  params: CompletionParams,
  model: Model,
): Promise<CompletionResponse> {
  // Convert ConversationMessage to ChatMessage if needed
  const normalizedParams = {
    ...params,
    model,
    messages: isConversationMessages(params.messages)
      ? convertToOpenAIMessages(params.messages)
      : params.messages,
  };

  if (isAnthropicModel(model)) {
    return await anthropicCompletion(normalizedParams);
  } else if (isGeminiModel(model)) {
    return await geminiCompletion(normalizedParams);
  } else if (isGroqModel(model)) {
    return await groqCompletion(normalizedParams);
  } else {
    return await openaiCompletion(normalizedParams);
  }
}

// Unified completion function that routes based on model with provider failover support
export async function createCompletion(params: CompletionParams): Promise<CompletionResponse> {
  const { model = MODELS.CLAUDE_4_5_SONNET, retry: retryOptions } = params;

  // Use provider failover by default
  const { result, metadata } = await retry(
    (fallbackModel) => executeCompletion(params, fallbackModel),
    model,
    retryOptions || {},
  );

  // Attach provider metadata to the response
  return {
    ...result,
    providerMetadata: metadata,
  };
}

/**
 * Internal function to route to the correct provider streaming function
 * This version does NOT include retry/failover - it's a direct call
 */
async function* executeStreamingCompletion(
  params: CompletionParams,
  model: Model,
): AsyncGenerator<StreamChunk> {
  // Convert ConversationMessage to ChatMessage if needed
  const normalizedParams = {
    ...params,
    model,
    messages: isConversationMessages(params.messages)
      ? convertToOpenAIMessages(params.messages)
      : params.messages,
  };

  if (isAnthropicModel(model)) {
    yield* anthropicStreamingCompletion(normalizedParams);
  } else if (isGroqModel(model)) {
    yield* openaiStreamingCompletion(normalizedParams, groq, model);
  } else {
    yield* openaiStreamingCompletion(normalizedParams, openrouter, model);
  }
}

const MAX_STREAM_RETRIES = 3;
const STREAM_RETRY_DELAY_MS = 1000;

function isRetryableStreamError(error: unknown): boolean {
  const err = error as { status?: number; message?: string };
  if (
    !err.status &&
    (err.message?.includes("Connection error") ||
      err.message?.includes("ECONNRESET") ||
      err.message?.includes("ETIMEDOUT") ||
      err.message?.includes("fetch failed"))
  ) {
    return true;
  }
  return (
    err.status === 429 ||
    err.status === 500 ||
    err.status === 502 ||
    err.status === 503 ||
    err.status === 504 ||
    err.status === 529
  );
}

// Streaming completion with retry on transient errors
export async function* createStreamingCompletion(params: CompletionParams) {
  const { model = MODELS.CLAUDE_4_5_SONNET } = params;

  for (let attempt = 0; attempt < MAX_STREAM_RETRIES; attempt++) {
    let hasYieldedContent = false;

    try {
      const generator = executeStreamingCompletion(params, model);

      for await (const chunk of generator) {
        if (chunk.type === "text" || chunk.type === "thinking" || chunk.type === "tool_use") {
          hasYieldedContent = true;
        }
        if (chunk.type === "end") {
          yield { ...chunk, model: { selected: model, used: model } };
        } else {
          yield chunk;
        }
      }
      return; // Success
    } catch (error: unknown) {
      const isRetryable = isRetryableStreamError(error);
      const isLastAttempt = attempt === MAX_STREAM_RETRIES - 1;

      // Only retry if no content has been yielded (safe to restart)
      // and the error is transient
      if (isRetryable && !hasYieldedContent && !isLastAttempt) {
        const delay = STREAM_RETRY_DELAY_MS * (attempt + 1);
        logger.warn(
          `Stream attempt ${attempt + 1}/${MAX_STREAM_RETRIES} failed, retrying in ${delay}ms`,
          {
            model,
            error: error instanceof Error ? error.message : String(error),
          },
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }

      // Not retryable, or content already yielded, or out of retries
      if (isLastAttempt && isRetryable) {
        logger.error(`Stream failed after ${MAX_STREAM_RETRIES} attempts`, { model });
      }
      throw error;
    }
  }
}
