import { z } from "zod";
import type { AgentCallbacks, ToolContext, ToolResult } from "./types";
import { FatalToolError, StaleDependenciesError } from "./types";

const debugMessageSchema = z
  .string()
  .describe("Debug note explaining what you're doing (shown to the user)");

/**
 * Extend a tool schema with a debugMessage field so the agent can annotate
 * what it's doing for debugging. Always included; UI decides whether to show it.
 */
export function withDebugMessage<T extends z.ZodObject<z.ZodRawShape>>(schema: T): T {
  return schema.extend({ debugMessage: debugMessageSchema }) as unknown as T;
}

export function schemaDescription(schema: { description?: string }, schemaName: string): string {
  if (!schema.description) {
    throw new Error(`Missing schema description: ${schemaName}`);
  }
  return schema.description;
}

let nextToolStreamMessageId = 0;

function createToolStreamMessageId(): number {
  nextToolStreamMessageId = (nextToolStreamMessageId + 1) % 1000;
  return Date.now() * 1000 + nextToolStreamMessageId;
}

/**
 * Wrap a handler so it emits tool_start/tool_result events and persists to DB.
 * Shared infrastructure — any agent can use this to get event emission and
 * persistence around shared handlers.
 */
export function wrapHandler<TInput, TResult extends ToolResult>(
  toolName: string,
  handler: (input: TInput, ctx: ToolContext) => Promise<TResult>,
  ctx: ToolContext,
  callbacks: AgentCallbacks,
) {
  return async (input: TInput): Promise<TResult> => {
    const userMsg = (input as Record<string, unknown>).debugMessage as string | undefined;
    const streamMessageId = createToolStreamMessageId();

    const messageId = await callbacks.onToolMessage(toolName, input);
    await callbacks.onEvent({
      type: "tool_start",
      data: { name: toolName, userMessage: userMsg, input, streamMessageId },
      timestamp: new Date().toISOString(),
    });

    let result: TResult;
    try {
      result = await handler(input, ctx);
    } catch (error) {
      if (error instanceof FatalToolError || error instanceof StaleDependenciesError) {
        ctx.abortTurn?.abort(error);
        const failureResult = { success: false, message: error.message } as TResult;
        await callbacks.onToolResult(messageId, failureResult);
        await callbacks.onEvent({
          type: "tool_result",
          data: {
            name: toolName,
            result: failureResult,
            success: false,
            streamMessageId,
            messageId,
          },
          timestamp: new Date().toISOString(),
        });
        return failureResult;
      }

      const message = error instanceof Error ? error.message : String(error);
      const failureResult = {
        success: false,
        message: `Tool execution failed: ${message}`,
      } as TResult;

      await callbacks.onToolResult(messageId, failureResult);
      await callbacks.onEvent({
        type: "tool_result",
        data: {
          name: toolName,
          result: failureResult,
          success: false,
          streamMessageId,
          messageId,
        },
        timestamp: new Date().toISOString(),
      });
      return failureResult;
    }

    // Keep cover-art, questions, asset-generated, and style-reference payloads out of persisted/model-visible tool results.
    // The raw events are emitted separately below for upload handling.
    const {
      coverArtEvent,
      questionsEvent,
      assetGeneratedEvent,
      assetGeneratedEvents,
      styleReferenceEvent,
      ...resultWithoutEvents
    } = result;

    await callbacks.onToolResult(messageId, resultWithoutEvents);

    // Strip internal event fields before sending to frontend
    const {
      image: _img,
      usage: _u,
      gameTestEvent,
      matchConfigEvent,
      ...resultForEvent
    } = resultWithoutEvents;

    await callbacks.onEvent({
      type: "tool_result",
      data: {
        name: toolName,
        result: resultForEvent,
        success: resultWithoutEvents.success,
        streamMessageId,
        messageId,
      },
      timestamp: new Date().toISOString(),
    });

    // Emit secondary events
    if (resultWithoutEvents.diff) {
      const inp = input as Record<string, unknown>;
      await callbacks.onEvent({
        type: "file_change",
        data: {
          path: inp.path as string,
          diff: resultWithoutEvents.diff,
          content: (inp.content as string) ?? "",
        },
        timestamp: new Date().toISOString(),
      });
    }
    if (gameTestEvent) {
      await callbacks.onEvent(gameTestEvent);
    }
    if (matchConfigEvent) {
      await callbacks.onEvent(matchConfigEvent);
    }
    if (coverArtEvent) {
      await callbacks.onEvent(coverArtEvent);
    }
    if (questionsEvent) {
      await callbacks.onEvent(questionsEvent);
    }
    if (assetGeneratedEvent) {
      await callbacks.onEvent(assetGeneratedEvent);
    }
    if (assetGeneratedEvents) {
      for (const event of assetGeneratedEvents) {
        await callbacks.onEvent(event);
      }
    }
    if (styleReferenceEvent) {
      await callbacks.onEvent(styleReferenceEvent);
    }

    return resultWithoutEvents as TResult;
  };
}
