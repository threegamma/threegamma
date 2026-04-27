import type { ToolName } from "@fifth-door/agent-tools";
import { readGameFiles } from "@fifth-door/agent-tools";
import type { ImageGenerationUsage } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { LoomAgentEffort, LoomAgentModelKey } from "@fifth-door/loom";
import type { ChannelEvent } from "@fifth-door/schemas";
import { type LoomAgent, runAgent } from "../../src/agent";
import { setupLoomSandbox } from "../../src/sandbox/setup";
import type { AgentSession } from "../../src/types";
import type { EvalInfrastructure } from "../shared/infrastructure";
import type { TurnSummary } from "../shared/scoring";
import type { DesignOutput } from "./design";
import type { FaithfulnessOutput } from "./faithfulness";

export type { TurnSummary };

export interface GenerationOutput {
  gameFiles: Record<string, string>;
  spec: string | null;
  usage: Record<string, unknown>;
  markBuiltCalled: boolean;
  error: string | null;
  turns: TurnSummary[];
  /** Count of calls that returned success: false, keyed by tool name */
  toolFailures: Record<string, number>;
  /** Raw image generation usage entries for cost calculation */
  imageUsage: ImageGenerationUsage[];
  /** Generated asset map (slug → data URL) for browser rendering */
  assetMap: Record<string, string>;
  /** Faithfulness scoring results (populated after generation if spec + gameFiles exist) */
  faithfulness: FaithfulnessOutput | null;
  /** Design scoring results (populated after faithfulness if screenshots exist) */
  design: DesignOutput | null;
}

export interface HarnessOptions {
  agent?: LoomAgent;
  modelKey?: LoomAgentModelKey;
  effort?: LoomAgentEffort;
  disableThinking?: boolean;
  tools?: readonly ToolName[];
  signal?: AbortSignal;
}

let taskCounter = 0;

/**
 * Run the full game generation pipeline for a single user message:
 * create sandbox → setup Loom → run agent → collect artifacts.
 *
 * Spec generation happens inside the agent via startBuilding, matching
 * production behavior. The spec is read from the session after the run.
 */
export async function runGeneration(
  infra: EvalInfrastructure,
  input: string,
  options: HarnessOptions = {},
): Promise<GenerationOutput> {
  await infra.start();

  const taskId = ++taskCounter;
  const sandbox = await infra.sandboxService.connectOrCreate();

  await setupLoomSandbox(sandbox);

  const gameRunner = infra.createGameRunner();

  const session: AgentSession = {
    conversationId: taskId,
    gameId: null,
    gameSlug: null,
    sandbox,
    messages: [{ role: "user", content: input }],
    gameFiles: {},
    rulebook: null,
    userId: "eval",
    devMode: false,
    spec: null,
    loomSearchService: infra.loomSearchService,
    gameRunner: gameRunner as unknown as AgentSession["gameRunner"],
    reportCapabilityGap: async (report) => {
      logger.info("Capability gap reported (eval)", {
        gapType: report.gapType,
        summary: report.requestSummary,
      });
    },
  };

  const pendingTools = new Map<number, string>();
  const toolFailures: Record<string, number> = {};
  let markBuiltSucceeded = false;
  const imageUsage: ImageGenerationUsage[] = [];
  const assetMap: Record<string, string> = {};

  const onEvent = async (event: ChannelEvent) => {
    if (event.type !== "asset_generated" && event.type !== "cover_art_generated") return;
    const data = (event.data ?? {}) as Record<string, unknown>;
    const entries = data.usage as ImageGenerationUsage[] | undefined;
    if (entries) imageUsage.push(...entries);
    if (event.type === "asset_generated" && data.base64 && data.slug) {
      const mediaType = (data.mediaType as string) || "image/png";
      assetMap[data.slug as string] = `data:${mediaType};base64,${data.base64 as string}`;
    }
  };
  const onToolMessage = async (toolName: string, _input: unknown) => {
    const id = taskId * 10000 + pendingTools.size;
    pendingTools.set(id, toolName);
    return id;
  };
  const onToolResult = async (messageId: number, output: unknown) => {
    const toolName = pendingTools.get(messageId);
    if (!toolName) return;
    const result = output as { success?: boolean } | null;
    if (result?.success === false) {
      toolFailures[toolName] = (toolFailures[toolName] ?? 0) + 1;
    }
    if (toolName === "markBuilt" && result?.success === true) {
      markBuiltSucceeded = true;
    }
  };

  let agentResult: { steps: unknown[]; usage: Record<string, unknown> };
  let error: string | null = null;

  try {
    agentResult = await runAgent({
      session,
      ...(options.agent
        ? { agent: options.agent }
        : {
            modelKey: options.modelKey,
            effort: options.effort,
            disableThinking: options.disableThinking,
            tools: options.tools,
          }),
      signal: options.signal,
      onEvent,
      onToolMessage,
      onToolResult,
    });
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    logger.error("Agent generation failed", { taskId, error });
    return {
      gameFiles: {},
      spec: session.spec,
      usage: {},
      markBuiltCalled: markBuiltSucceeded,
      error,
      turns: [],
      toolFailures,
      imageUsage,
      assetMap,
      faithfulness: null,
      design: null,
    };
  } finally {
    gameRunner.destroyAll();
  }

  const turns = agentResult.steps as TurnSummary[];
  const gameFiles = await readGameFiles(sandbox);

  return {
    gameFiles,
    spec: session.spec,
    usage: agentResult.usage,
    markBuiltCalled: markBuiltSucceeded,
    error,
    turns,
    toolFailures,
    imageUsage,
    assetMap,
    faithfulness: null,
    design: null,
  };
}
