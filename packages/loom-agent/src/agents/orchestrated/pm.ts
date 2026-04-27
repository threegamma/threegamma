import { formatSkillResults, schemas } from "@fifth-door/agent-tools";
import { type ChatMessage, createCompletion, MODELS, type Model } from "@fifth-door/inference";
import { loadSkills as resolveSkills } from "@fifth-door/knowledge-base";
import { logger } from "@fifth-door/logger";
import { buildPMSystemPrompt } from "./pm-prompt";

export interface DesignDecision {
  category: "data-strategy" | "difficulty" | "scoring" | "content-architecture" | "ux" | "other";
  decision: string;
}

export interface ImplementationTask {
  id: string;
  title: string;
  files: string[];
  description: string;
}

export interface AssetDeclaration {
  slug: string;
  description: string;
}

export interface CoverArtParams {
  gameTitle: string;
  gameDescription: string;
  visualElements?: string;
  chromeColor?: string;
}

export interface PMPlan {
  spec: string;
  designDecisions: DesignDecision[];
  tasks: ImplementationTask[];
  assets: {
    images: AssetDeclaration[];
    soundSets: string[];
  };
  coverArt?: CoverArtParams;
}

export interface AssetPatch {
  add?: AssetDeclaration[];
  remove?: string[];
  update?: AssetDeclaration[];
}

export interface PMEdit {
  spec?: string;
  tasks: ImplementationTask[];
  assets?: AssetPatch;
  coverArt?: CoverArtParams;
}

export interface PMQuestion {
  question: string;
  options?: Array<{ text: string; recommended?: boolean }>;
}

export interface PMResponse {
  message: string;
  questions?: PMQuestion[];
}

export type PMResult = (
  | { type: "plan"; output: PMPlan }
  | { type: "edit"; output: PMEdit }
  | { type: "respond"; output: PMResponse }
) & {
  /** Full PM conversation for persistence across turns. */
  pmHistory: ChatMessage[];
};

const DEFAULT_PM_MODEL = MODELS.CLAUDE_4_6_OPUS;

const ALL_TOOLS = [
  schemas.LOAD_SKILLS_TOOL,
  schemas.SUBMIT_PLAN_TOOL,
  schemas.SUBMIT_EDIT_TOOL,
  schemas.RESPOND_TOOL,
];
const FORCE_PLAN_TOOLS = [
  schemas.LOAD_SKILLS_TOOL,
  schemas.SUBMIT_PLAN_TOOL,
  schemas.SUBMIT_EDIT_TOOL,
];

const MAX_PM_ITERATIONS = 30;

export interface RunPMOptions {
  /** New user message to append to the conversation. */
  userMessage: string;
  existingSpec?: string;
  existingAssets?: AssetDeclaration[];
  model?: Model;
  /**
   * Restored PM conversation from a prior turn. When provided, the new user
   * message is appended to this history (with a refreshed system prompt)
   * instead of building from scratch.
   */
  pmHistory?: ChatMessage[];
  /**
   * When true, omits the `respond` tool and instructs the PM to commit to a
   * plan or edit instead of asking clarifying questions. Intended for evals
   * and A/B comparisons. Do not use in prod.
   */
  forcePlan?: boolean;
}

/**
 * Kysely's CamelCasePlugin transforms JSONB keys on write/read, so persisted
 * ChatMessage fields come back camelCased (toolCalls, toolCallId). This
 * normalizes them back to the snake_case that ChatMessage and the Anthropic
 * converter expect.
 */
function normalizeChatMessage(m: Record<string, unknown>): ChatMessage {
  const msg: ChatMessage = {
    role: m.role as ChatMessage["role"],
    content: (m.content as string) ?? "",
  };
  const toolCalls = m.tool_calls ?? m.toolCalls;
  if (Array.isArray(toolCalls)) {
    msg.tool_calls = toolCalls.map((tc: Record<string, unknown>) => ({
      id: tc.id as string,
      type: "function" as const,
      function: tc.function as { name: string; arguments: string },
    }));
  }
  const toolCallId = (m.tool_call_id ?? m.toolCallId) as string | undefined;
  if (toolCallId) {
    msg.tool_call_id = toolCallId;
  }
  return msg;
}

export async function runPM(options: RunPMOptions): Promise<PMResult> {
  const { userMessage, existingSpec, forcePlan = false, pmHistory } = options;
  const model = options.model ?? DEFAULT_PM_MODEL;

  const systemPrompt = buildPMSystemPrompt(existingSpec, options.existingAssets, { forcePlan });
  const tools = forcePlan ? FORCE_PLAN_TOOLS : ALL_TOOLS;

  let conversation: ChatMessage[];

  if (pmHistory && pmHistory.length > 0) {
    conversation = (pmHistory as unknown as Record<string, unknown>[]).map(normalizeChatMessage);
    conversation[0] = { role: "system", content: systemPrompt };
    conversation.push({ role: "user", content: userMessage });
  } else {
    conversation = [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ];
  }

  logger.info("PM agent: starting inference", {
    hasHistory: !!pmHistory,
    historyLength: pmHistory?.length ?? 0,
    hasExistingSpec: !!existingSpec,
    model,
  });

  const start = Date.now();

  for (let iteration = 0; iteration < MAX_PM_ITERATIONS; iteration++) {
    const result = await createCompletion({
      model,
      messages: conversation,
      tools,
      tool_choice: { type: "any" },
      temperature: 0.7,
      maxTokens: 16384,
    });

    const toolCall = result.message.tool_calls?.[0];
    if (!toolCall) {
      const elapsed = Date.now() - start;
      logger.error("PM agent did not call any tool", {
        iteration,
        elapsed,
        contentPreview: result.message.content?.slice(0, 500),
      });
      throw new Error("PM agent completed without calling a tool");
    }

    let args: Record<string, unknown>;
    try {
      args = JSON.parse(toolCall.function.arguments);
    } catch (err) {
      const elapsed = Date.now() - start;
      logger.error("PM agent produced invalid tool arguments", {
        iteration,
        elapsed,
        toolName: toolCall.function.name,
        error: err instanceof Error ? err.message : String(err),
        argsPreview: toolCall.function.arguments.slice(0, 500),
      });
      throw new Error(`PM agent produced malformed ${toolCall.function.name} arguments`);
    }

    if (toolCall.function.name === "loadSkills") {
      const slugs = Array.isArray(args.slugs) ? (args.slugs as string[]) : [];
      const results = resolveSkills(slugs);
      logger.info("PM agent: loadSkills", {
        iteration,
        requested: slugs,
        found: results.filter((r) => r.found).map((r) => r.slug),
        missing: results.filter((r) => !r.found).map((r) => r.slug),
      });

      conversation.push({
        role: "assistant",
        content: result.message.content ?? "",
        tool_calls: [toolCall],
      });
      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: formatSkillResults(results),
      });
      continue;
    }

    const elapsed = Date.now() - start;

    // For history continuity, record the assistant's reasoning as a plain
    // text message. We intentionally omit the terminal tool_use block —
    // it has no tool_result, which would make the conversation invalid
    // for the Anthropic API on the next turn.
    if (result.message.content) {
      conversation.push({ role: "assistant", content: result.message.content });
    }

    switch (toolCall.function.name) {
      case "submitPlan": {
        const plan = args as unknown as PMPlan;
        if (!plan.spec || !plan.tasks || !plan.designDecisions) {
          throw new Error(
            "PM agent plan missing required fields (spec, tasks, or designDecisions)",
          );
        }
        plan.assets = {
          images: plan.assets?.images ?? [],
          soundSets: plan.assets?.soundSets ?? [],
        };
        logger.info("PM agent: plan produced", {
          iterations: iteration + 1,
          elapsed,
          specLength: plan.spec.length,
          designDecisionCount: plan.designDecisions.length,
          taskCount: plan.tasks.length,
          imageAssetCount: plan.assets.images.length,
          soundSetCount: plan.assets.soundSets.length,
          hasCoverArt: !!plan.coverArt,
        });
        return { type: "plan", output: plan, pmHistory: conversation };
      }

      case "submitEdit": {
        const edit = args as unknown as PMEdit;
        edit.tasks = edit.tasks ?? [];
        if (edit.assets) {
          const ops =
            (edit.assets.add?.length ?? 0) +
            (edit.assets.remove?.length ?? 0) +
            (edit.assets.update?.length ?? 0);
          if (ops === 0) edit.assets = undefined;
        }
        if (edit.tasks.length === 0 && !edit.assets && !edit.spec && !edit.coverArt) {
          throw new Error("PM agent edit has no tasks, assets, spec update, or cover art");
        }
        logger.info("PM agent: edit produced", {
          iterations: iteration + 1,
          elapsed,
          hasSpecUpdate: !!edit.spec,
          hasAssetUpdate: !!edit.assets,
          hasCoverArt: !!edit.coverArt,
          taskCount: edit.tasks.length,
        });
        return { type: "edit", output: edit, pmHistory: conversation };
      }

      case "respond": {
        const response = args as unknown as PMResponse;
        if (!response.message) {
          throw new Error("PM agent respond missing message");
        }
        logger.info("PM agent: response produced", {
          iterations: iteration + 1,
          elapsed,
          messageLength: response.message.length,
          questionCount: response.questions?.length ?? 0,
        });
        return { type: "respond", output: response, pmHistory: conversation };
      }

      default:
        throw new Error(`PM agent called unknown tool: ${toolCall.function.name}`);
    }
  }

  throw new Error(
    `PM agent exceeded ${MAX_PM_ITERATIONS} iterations without calling a terminator tool`,
  );
}
