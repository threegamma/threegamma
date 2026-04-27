import type { AgentCallbacks, ToolContext } from "@fifth-door/agent-tools";
import * as aiSdk from "ai";
import { wrapAISDK } from "braintrust";
import { AiAgent } from "./agents/default/ai";
import { buildToolContext } from "./tooling/context";
import type { AgentResult, AgentSession, RunAgentOptions } from "./types";

const { generateText } = wrapAISDK(aiSdk);

export { generateText };

/**
 * What the infrastructure provides to the agent.
 *
 * The agent receives the raw session and capabilities — NOT pre-built tools.
 * The agent decides how to build its tool surface from shared handlers.
 */
export interface AgentContext {
  /** Full agent session (sandbox, game files, messages, services, etc.) */
  session: AgentSession;
  /** Pre-built ToolContext for passing to shared handlers */
  toolContext: ToolContext;
  /** Event emission and tool persistence callbacks */
  callbacks: AgentCallbacks;
  /** Abort signal (combines external signal + fatal tool errors) */
  signal: AbortSignal;
  /** Abort controller the agent can use to abort on fatal errors */
  abortController: AbortController;
  /** Durable execution wrapper (Inngest step.ai.wrap) */
  runTurn?: <T>(turnNumber: number, fn: () => Promise<T>) => Promise<T>;
}

/** The contract every agent implementation must satisfy */
export interface LoomAgent {
  /** Human-readable name for logging/experiments */
  readonly name: string;
  /** Run the agent to completion, returning final result */
  run(context: AgentContext): Promise<AgentResult>;
}

/**
 * Run the game generation agent.
 *
 * Infrastructure wiring: builds ToolContext and AgentContext from the session,
 * then delegates to the provided agent (or AiAgent by default).
 */
export async function runAgent(options: RunAgentOptions): Promise<AgentResult> {
  const { session, signal, onEvent, onToolMessage, onToolResult, runTurn } = options;

  const fatalAbort = new AbortController();
  if (signal) {
    signal.addEventListener("abort", () => fatalAbort.abort(signal.reason), { once: true });
  }

  const toolContext = buildToolContext(
    session,
    (spec: string) => {
      session.spec = spec;
    },
    fatalAbort,
  );

  const context: AgentContext = {
    session,
    toolContext,
    callbacks: { onEvent, onToolMessage, onToolResult },
    signal: fatalAbort.signal,
    abortController: fatalAbort,
    runTurn,
  };

  const agent =
    "agent" in options
      ? options.agent
      : new AiAgent({
          modelKey: options.modelKey,
          effort: options.effort,
          disableThinking: options.disableThinking,
          tools: options.tools,
        });

  return agent.run(context);
}
