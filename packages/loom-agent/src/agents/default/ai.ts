import {
  buildDefaultTools,
  buildToolSet,
  FatalToolError,
  readGameFiles,
  StaleDependenciesError,
  type ToolName,
} from "@fifth-door/agent-tools";
import { logger } from "@fifth-door/logger";
import type { LoomAgentEffort, LoomAgentModelKey } from "@fifth-door/loom";
import type { LanguageModel, ModelMessage, SystemModelMessage } from "ai";
import * as aiSdk from "ai";
import { pruneMessages } from "ai";
import { wrapAISDK } from "braintrust";
import type { AgentContext, LoomAgent } from "../../agent";
import { collapseAssistantNarration } from "../../compaction";
import { convertMessagesToAISDK } from "../../messages";
import {
  isOpenAIModel,
  resolveAnthropicOptions,
  resolveModel,
  resolveOpenAIOptions,
} from "../../models";
import { buildPrompt, TURN_REMINDER } from "../../prompt";
import {
  appendStreamErrorsToNoOutputError,
  isNoOutputGeneratedError,
  summarizeStreamError,
} from "../../stream-errors";
import {
  estimateContextTokens,
  estimateMessageTokens,
  estimateTokens,
  truncateToTokenBudget,
} from "../../token-estimation";
import type { AgentResult, DBMessage } from "../../types";
import { addUsageSummary, emptyUsageSummary, fromAISDKUsage, type UsageSummary } from "../../usage";

const MAX_AGENT_TURNS = 100;
const MAX_CONSECUTIVE_IDENTICAL_FAILURES = 3;
const GAME_FILES_CONTEXT_HEADER = "[Current game source files]";
const AI_SDK_MAX_RETRIES = 4;
const MAX_EMPTY_OUTPUT_RETRIES = 2;
const MAX_TRUNCATED_TURN_RETRIES = 2;
const CONTEXT_TOKEN_BUDGET = 150_000;
const COMPACTION_TOKEN_BUDGET = 100_000;
const EMPTY_OUTPUT_RETRY_INSTRUCTION =
  "Your previous response produced no visible output. Continue the task with either tool calls or a user-facing response.";
const TRUNCATED_FINISH_REASONS = new Set(["error", "length", "content-filter"]);
const ANTHROPIC_CACHE_CONTROL = {
  anthropic: { cacheControl: { type: "ephemeral" as const } },
};

const GAME_FILE_EXTENSIONS = new Set([".ts", ".tsx"]);

function isInjectableGameFile(path: string): boolean {
  if (path.startsWith("dist/") || path.includes("/dist/")) return false;
  const ext = path.slice(path.lastIndexOf("."));
  return GAME_FILE_EXTENSIONS.has(ext);
}

function formatGameFilesForContext(gameFiles: Record<string, string>): string {
  const parts = [GAME_FILES_CONTEXT_HEADER, ""];
  for (const [path, content] of Object.entries(gameFiles)) {
    if (!isInjectableGameFile(path)) continue;
    parts.push(`=== ${path} ===`, content, "");
  }
  return parts.join("\n");
}

/**
 * Build system prompt as an array of messages: a stable cached block followed
 * by optional dynamic blocks (spec, reminders, retry instructions) that can
 * change between turns without invalidating the cache on the main prompt.
 */
function buildSystemMessages(
  basePrompt: string,
  includeReminder: boolean,
  retryInstruction?: string,
  spec?: string | null,
): SystemModelMessage[] {
  const messages: SystemModelMessage[] = [
    { role: "system", content: basePrompt, providerOptions: ANTHROPIC_CACHE_CONTROL },
  ];
  if (spec) {
    messages.push({
      role: "system",
      content: `# Game Specification\n\nBuild the game according to this specification. Every behavioral assertion described here should be implemented faithfully.\n\n${spec}`,
      providerOptions: ANTHROPIC_CACHE_CONTROL,
    });
  }
  const dynamic = [includeReminder ? TURN_REMINDER : "", retryInstruction ?? ""]
    .filter(Boolean)
    .join("\n\n");
  if (dynamic) {
    messages.push({ role: "system", content: dynamic });
  }
  return messages;
}

/**
 * Return a shallow copy of messages with a cache breakpoint on the last element.
 * Combined with system-level caching, this gives Anthropic two breakpoints:
 * one for the stable system prompt, one for the end of the conversation prefix.
 */
function withCacheBreakpoint(messages: ModelMessage[]): ModelMessage[] {
  if (messages.length === 0) return messages;
  const result = [...messages];
  const last = result.length - 1;
  result[last] = {
    ...result[last],
    providerOptions: { ...result[last].providerOptions, ...ANTHROPIC_CACHE_CONTROL },
  };
  return result;
}

const { streamText } = wrapAISDK(aiSdk);

/**
 * Whether to append the per-turn capability reminder to system.
 * Requires a prior user message to be present.
 */
function shouldAppendTurnReminder(messages: DBMessage[], firstStreamOfUserTurn = true): boolean {
  return messages.some((m) => m.role === "assistant") && firstStreamOfUserTurn;
}

// ---------------------------------------------------------------------------
// Turn execution
// ---------------------------------------------------------------------------

interface SerializedTurnResult {
  text: string;
  finishReason: string;
  toolCallCount: number;
  toolNames: string[];
  responseMessages: ModelMessage[];
  usage: UsageSummary;
  fatalError?: string;
  needsSandboxReplacement?: boolean;
}

interface TurnContext {
  model: LanguageModel;
  baseSystem: string;
  spec: string | null;
  messages: ModelMessage[];
  tools: ReturnType<typeof buildDefaultTools>;
  signal?: AbortSignal;
  modelKey?: LoomAgentModelKey;
  effort?: LoomAgentEffort;
  disableThinking?: boolean;
  onEvent: (event: import("@fifth-door/schemas").ChannelEvent) => Promise<void>;
  sessionId: number;
  sessionMessages: DBMessage[];
  turnNumber: number;
  firstStreamOfUserTurn: boolean;
  retryInstruction?: string;
}

async function executeTurn(ctx: TurnContext): Promise<SerializedTurnResult> {
  let emittedThinkingEvent = false;
  let streamedTurnText = "";
  const streamErrors: string[] = [];

  const includeReminder = shouldAppendTurnReminder(ctx.sessionMessages, ctx.firstStreamOfUserTurn);

  const result = streamText({
    model: ctx.model,
    system: buildSystemMessages(ctx.baseSystem, includeReminder, ctx.retryInstruction, ctx.spec),
    messages: withCacheBreakpoint(ctx.messages),
    tools: ctx.tools,
    maxRetries: AI_SDK_MAX_RETRIES,
    stopWhen: aiSdk.stepCountIs(1),
    abortSignal: ctx.signal,
    providerOptions: {
      anthropic: resolveAnthropicOptions(ctx.modelKey, ctx.effort, ctx.disableThinking),
      ...(isOpenAIModel(ctx.modelKey) && {
        openai: resolveOpenAIOptions(ctx.effort),
      }),
    },
    onChunk: async ({ chunk }) => {
      if (chunk.type === "text-delta" && chunk.text) {
        streamedTurnText += chunk.text;
        await ctx.onEvent({
          type: "text",
          data: { content: chunk.text },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (chunk.type === "tool-input-start") {
        await ctx.onEvent({
          type: "tool_use_start",
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (chunk.type === "reasoning-delta" && chunk.text && !emittedThinkingEvent) {
        emittedThinkingEvent = true;
        await ctx.onEvent({
          type: "thinking",
          data: { content: chunk.text },
          timestamp: new Date().toISOString(),
        });
      }
    },
    onError: async ({ error }) => {
      const summary = summarizeStreamError(error);
      streamErrors.push(summary);
      logger.error("Agent turn stream error", {
        sessionId: ctx.sessionId,
        turnNumber: ctx.turnNumber,
        error: summary,
      });
    },
  });

  let text: string;
  let finishReason: string;
  let toolCalls: Awaited<typeof result.toolCalls>;
  let usage: Awaited<typeof result.usage>;
  let response: Awaited<typeof result.response>;

  try {
    [text, finishReason, toolCalls, usage, response] = await Promise.all([
      result.text,
      result.finishReason,
      result.toolCalls,
      result.usage,
      result.response,
    ]);
  } catch (error) {
    if (ctx.signal?.aborted) {
      const reason = ctx.signal.reason;
      return {
        text: "",
        finishReason: "abort",
        toolCallCount: 0,
        toolNames: [],
        responseMessages: [],
        usage: emptyUsageSummary(),
        fatalError: reason instanceof FatalToolError ? reason.message : undefined,
        needsSandboxReplacement: reason instanceof StaleDependenciesError ? true : undefined,
      };
    }
    throw appendStreamErrorsToNoOutputError(error, streamErrors);
  }

  if (text.length > 0) {
    if (streamedTurnText.length === 0) {
      await ctx.onEvent({
        type: "text",
        data: { content: text },
        timestamp: new Date().toISOString(),
      });
    } else if (text.startsWith(streamedTurnText) && text.length > streamedTurnText.length) {
      const missingText = text.slice(streamedTurnText.length);
      await ctx.onEvent({
        type: "text",
        data: { content: missingText },
        timestamp: new Date().toISOString(),
      });
    } else if (text !== streamedTurnText) {
      logger.warn("Turn text mismatch between streamed chunks and final result", {
        sessionId: ctx.sessionId,
        turnNumber: ctx.turnNumber,
        streamedLength: streamedTurnText.length,
        resultLength: text.length,
      });
    }
  }

  const toolNames = toolCalls
    .filter((tc): tc is NonNullable<typeof tc> => tc != null)
    .map((tc) => tc.toolName);

  // Step outputs are persisted by Inngest when wrapped in step.ai.wrap.
  // Ensure they are plain JSON values.
  const responseMessages = JSON.parse(JSON.stringify(response.messages)) as ModelMessage[];

  return {
    text,
    finishReason,
    toolCallCount: toolCalls.length,
    toolNames,
    responseMessages,
    usage: fromAISDKUsage(usage),
  };
}

// ---------------------------------------------------------------------------
// Post-turn decisions
// ---------------------------------------------------------------------------

interface LoopState {
  emptyOutputRetries: number;
  truncatedTurnRetries: number;
  firstStreamOfUserTurn: boolean;
  lastFailureKey: string | null;
  identicalFailureStreak: number;
}

function didToolSucceed(toolName: string, responseMessages: ModelMessage[]): boolean {
  for (const msg of responseMessages) {
    if (msg.role !== "tool" || !Array.isArray(msg.content)) continue;
    for (const part of msg.content) {
      if (part.type !== "tool-result" || part.toolName !== toolName) continue;
      if (part.output.type !== "json") continue;
      const value = part.output.value as { success?: boolean } | null;
      if (value?.success === true) return true;
    }
  }
  return false;
}

function extractFailureKey(responseMessages: ModelMessage[]): string | null {
  const failures: string[] = [];
  for (const msg of responseMessages) {
    if (msg.role !== "tool" || !Array.isArray(msg.content)) continue;
    for (const part of msg.content) {
      if (part.type !== "tool-result") continue;
      if (part.output.type !== "json") continue;
      const value = part.output.value as { success?: boolean; message?: string } | null;
      if (value?.success === false && value?.message) {
        failures.push(`${part.toolName}:${value.message}`);
      }
    }
  }
  return failures.length > 0 ? failures.sort().join("\n") : null;
}

/** Truncated turn with no tool calls — worth retrying with same messages. */
function shouldRetryTruncatedTurn(
  turnResult: SerializedTurnResult,
  state: LoopState,
  sessionId: number,
  turnNumber: number,
): boolean {
  if (
    turnResult.toolCallCount !== 0 ||
    !TRUNCATED_FINISH_REASONS.has(turnResult.finishReason) ||
    state.truncatedTurnRetries >= MAX_TRUNCATED_TURN_RETRIES
  ) {
    return false;
  }
  state.truncatedTurnRetries++;
  logger.warn("Agent turn truncated, retrying", {
    sessionId,
    turnNumber,
    finishReason: turnResult.finishReason,
    retry: state.truncatedTurnRetries,
  });
  return true;
}

/** Same tool failing with the same error across consecutive turns. */
function isCircuitBroken(
  turnResult: SerializedTurnResult,
  state: LoopState,
  sessionId: number,
): boolean {
  const failureKey = extractFailureKey(turnResult.responseMessages);
  if (failureKey && failureKey === state.lastFailureKey) {
    state.identicalFailureStreak++;
  } else {
    state.lastFailureKey = failureKey;
    state.identicalFailureStreak = failureKey ? 1 : 0;
  }

  if (state.identicalFailureStreak >= MAX_CONSECUTIVE_IDENTICAL_FAILURES) {
    logger.warn("Circuit breaker: agent stuck in identical failure loop", {
      sessionId,
      consecutiveFailures: state.identicalFailureStreak,
    });
    return true;
  }
  return false;
}

/** Agent is done: no more tool calls, non-tool finish, or markBuilt succeeded. */
function isTurnComplete(turnResult: SerializedTurnResult): boolean {
  return (
    turnResult.toolCallCount === 0 ||
    turnResult.finishReason !== "tool-calls" ||
    didToolSucceed("markBuilt", turnResult.responseMessages)
  );
}

function buildAgentResult(
  finalText: string,
  turnSummaries: Array<{ turn: number; finishReason: string; toolCalls: number }>,
  totalUsage: UsageSummary,
): AgentResult {
  return {
    text: finalText,
    steps: turnSummaries,
    usage: totalUsage as unknown as Record<string, unknown>,
  };
}

// ---------------------------------------------------------------------------
// AiAgent
// ---------------------------------------------------------------------------

export interface AiAgentConfig {
  modelKey?: LoomAgentModelKey;
  effort?: LoomAgentEffort;
  disableThinking?: boolean;
  /** Tools to inject (omit for default tools) */
  tools?: readonly ToolName[];
  /** Override the default system prompt. When set, replaces buildPrompt() entirely. */
  systemPrompt?: string;
  /** When true, re-applies the context pipeline mid-loop to bound context growth. */
  reapplyCompaction?: boolean;
}

export class AiAgent implements LoomAgent {
  readonly name: string;

  constructor(private config: AiAgentConfig = {}) {
    this.name = `default/${config.modelKey ?? "default"}`;
  }

  async run(context: AgentContext): Promise<AgentResult> {
    const { session, toolContext, callbacks, signal: turnSignal, runTurn } = context;

    const tools = this.config.tools
      ? buildToolSet(toolContext, callbacks, callbacks.onEvent, this.config.tools)
      : buildDefaultTools(toolContext, callbacks, callbacks.onEvent);

    const model = resolveModel(this.config.modelKey);
    const baseSystem =
      this.config.systemPrompt ??
      buildPrompt({
        currentDate: new Date().toISOString().split("T")[0],
        remixContext: session.remixContext,
      });

    // Prior-turn context pipeline: convert → prune → collapse → inject game code → truncate
    let messages: ModelMessage[] = convertMessagesToAISDK(session.messages);
    messages = pruneMessages({
      messages,
      reasoning: "before-last-message",
      toolCalls: "before-last-message",
      emptyMessages: "remove",
    });

    messages = collapseAssistantNarration(messages);

    let gameCodeMessage: ModelMessage | null = null;
    if (Object.keys(session.gameFiles).length > 0) {
      const gameContext = formatGameFilesForContext(session.gameFiles);
      if (gameContext.length > GAME_FILES_CONTEXT_HEADER.length + 2) {
        gameCodeMessage = { role: "user" as const, content: gameContext };
      }
    }

    const systemForBudget = buildSystemMessages(baseSystem, true);
    const fixedOverhead =
      estimateContextTokens(systemForBudget, []) +
      (gameCodeMessage ? estimateTokens(gameCodeMessage.content as string) : 0);
    const messageBudget = CONTEXT_TOKEN_BUDGET - fixedOverhead;

    const preCount = messages.length;

    messages = truncateToTokenBudget(messages, messageBudget);
    if (messages.length < preCount) {
      logger.info("Context truncated to fit token budget", {
        sessionId: session.conversationId,
        messagesBefore: preCount,
        messagesAfter: messages.length,
        tokenBudget: messageBudget,
      });
    }

    if (gameCodeMessage) {
      messages = [...messages, gameCodeMessage];
    }

    const turnSummaries: Array<{ turn: number; finishReason: string; toolCalls: number }> = [];
    let totalUsage = emptyUsageSummary();
    let finalText = "";

    const state: LoopState = {
      emptyOutputRetries: 0,
      truncatedTurnRetries: 0,
      firstStreamOfUserTurn: true,
      lastFailureKey: null,
      identicalFailureStreak: 0,
    };

    for (let turnNumber = 1; turnNumber <= MAX_AGENT_TURNS; turnNumber++) {
      if (turnSignal.aborted) break;

      // Build per-turn context (session.spec may be updated by startBuilding tool)
      const turnCtx: TurnContext = {
        model,
        baseSystem,
        spec: session.spec,
        messages,
        tools,
        signal: turnSignal,
        modelKey: this.config.modelKey,
        effort: this.config.effort,
        disableThinking: this.config.disableThinking,
        onEvent: callbacks.onEvent,
        sessionId: session.conversationId,
        sessionMessages: session.messages,
        turnNumber,
        firstStreamOfUserTurn: state.firstStreamOfUserTurn,
        retryInstruction: state.emptyOutputRetries > 0 ? EMPTY_OUTPUT_RETRY_INSTRUCTION : undefined,
      };

      // Execute turn
      let turnResult: SerializedTurnResult;
      try {
        turnResult = runTurn
          ? await runTurn(turnNumber, () => executeTurn(turnCtx))
          : await executeTurn(turnCtx);
      } catch (error) {
        if (
          isNoOutputGeneratedError(error) &&
          state.emptyOutputRetries < MAX_EMPTY_OUTPUT_RETRIES
        ) {
          state.emptyOutputRetries++;
          logger.warn("Agent produced no output, retrying with nudge", {
            sessionId: session.conversationId,
            retry: state.emptyOutputRetries,
            maxRetries: MAX_EMPTY_OUTPUT_RETRIES,
          });
          continue;
        }
        throw error;
      }
      state.emptyOutputRetries = 0;

      if (turnResult.fatalError) {
        logger.error("Agent turn terminated by FatalToolError", {
          sessionId: session.conversationId,
          error: turnResult.fatalError,
        });
        return {
          ...buildAgentResult(finalText, turnSummaries, totalUsage),
          fatalError: turnResult.fatalError,
        };
      }

      if (turnResult.needsSandboxReplacement) {
        return {
          ...buildAgentResult(finalText, turnSummaries, totalUsage),
          needsSandboxReplacement: true,
        };
      }

      // Accumulate results
      messages = [...messages, ...turnResult.responseMessages];

      if (this.config.reapplyCompaction) {
        const estimated = messages.reduce((s, m) => s + estimateMessageTokens(m), 0);
        if (estimated > COMPACTION_TOKEN_BUDGET) {
          messages = await this.compactContext(messages, baseSystem, session);
        }
      }

      if (turnResult.toolCallCount > 0 && turnResult.finishReason === "tool-calls") {
        state.firstStreamOfUserTurn = false;
      }
      totalUsage = addUsageSummary(totalUsage, turnResult.usage);
      turnSummaries.push({
        turn: turnNumber,
        finishReason: turnResult.finishReason,
        toolCalls: turnResult.toolCallCount,
        ...(turnResult.toolNames.length > 0 && { toolNames: turnResult.toolNames }),
      });
      if (turnResult.text) {
        finalText += turnResult.text;
      }

      // Decide: retry, stop, or continue
      if (shouldRetryTruncatedTurn(turnResult, state, session.conversationId, turnNumber)) continue;
      if (isCircuitBroken(turnResult, state, session.conversationId)) {
        return buildAgentResult(finalText, turnSummaries, totalUsage);
      }
      if (isTurnComplete(turnResult)) {
        return buildAgentResult(finalText, turnSummaries, totalUsage);
      }
      state.truncatedTurnRetries = 0;
    }

    if (turnSignal.aborted) {
      return buildAgentResult(finalText, turnSummaries, totalUsage);
    }

    throw new Error(`Agent exceeded maximum turns (${MAX_AGENT_TURNS})`);
  }

  private async compactContext(
    messages: ModelMessage[],
    baseSystem: string,
    session: AgentContext["session"],
  ): Promise<ModelMessage[]> {
    const gameFiles = await readGameFiles(session.sandbox);

    let compacted = pruneMessages({
      messages,
      reasoning: "before-last-message",
      toolCalls: "before-last-message",
      emptyMessages: "remove",
    });

    compacted = collapseAssistantNarration(compacted);

    let gameCodeMessage: ModelMessage | null = null;
    if (Object.keys(gameFiles).length > 0) {
      const gameContext = formatGameFilesForContext(gameFiles);
      if (gameContext.length > GAME_FILES_CONTEXT_HEADER.length + 2) {
        gameCodeMessage = { role: "user" as const, content: gameContext };
      }
    }

    const systemForBudget = buildSystemMessages(baseSystem, true, undefined, session.spec);
    const fixedOverhead =
      estimateContextTokens(systemForBudget, []) +
      (gameCodeMessage ? estimateTokens(gameCodeMessage.content as string) : 0);
    const messageBudget = COMPACTION_TOKEN_BUDGET - fixedOverhead;

    const preCount = compacted.length;
    compacted = truncateToTokenBudget(compacted, messageBudget);

    if (compacted.length < preCount) {
      logger.info("Mid-loop context compacted", {
        messagesBefore: preCount,
        messagesAfter: compacted.length,
        tokenBudget: messageBudget,
        hasGameFiles: !!gameCodeMessage,
      });
    }

    if (gameCodeMessage) {
      compacted = [...compacted, gameCodeMessage];
    }

    return compacted;
  }
}
