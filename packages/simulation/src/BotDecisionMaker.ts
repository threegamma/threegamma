import type { Tool } from "@fifth-door/inference";
import { createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { AvailableAction, FieldConstraint } from "@fifth-door/loom";
import { renderPrompt } from "@fifth-door/prompts";

interface ActionWithId extends AvailableAction {
  actionId: string;
}

/**
 * Generate a unique action ID from name + data.
 * For simple data types (string/number), includes the data in the ID.
 * For complex data types (object/array), uses index as fallback.
 */
function generateActionId(action: AvailableAction, index: number): string {
  if (action.data === undefined) {
    return action.name;
  }

  if (typeof action.data === "string") {
    return `${action.name}_${action.data}`;
  }
  if (typeof action.data === "number") {
    return `${action.name}_${action.data}`;
  }

  return `${action.name}_${index}`;
}

/**
 * Assign unique IDs to actions, handling duplicates.
 */
function assignActionIds(actions: AvailableAction[]): ActionWithId[] {
  const usedIds = new Set<string>();
  return actions.map((action, index) => {
    let actionId = generateActionId(action, index);

    if (usedIds.has(actionId)) {
      actionId = `${actionId}_${index}`;
    }
    usedIds.add(actionId);

    return { ...action, actionId };
  });
}

function buildParamsSchema(actions: ActionWithId[]): Record<string, unknown> {
  const properties: Record<string, unknown> = {};

  for (const action of actions) {
    if (!action.input) continue;

    for (const [fieldName, constraint] of Object.entries(action.input) as [
      string,
      FieldConstraint,
    ][]) {
      if (properties[fieldName]) continue;

      if (constraint.type === "text") {
        const prop: Record<string, unknown> = {
          type: "string",
          description: `Text input for ${fieldName}`,
        };
        if (constraint.minLength !== undefined) prop.minLength = constraint.minLength;
        if (constraint.maxLength !== undefined) prop.maxLength = constraint.maxLength;
        properties[fieldName] = prop;
      } else if (constraint.type === "number") {
        const prop: Record<string, unknown> = {
          type: "number",
          description: `Number input for ${fieldName}`,
        };
        if (constraint.min !== undefined) prop.minimum = constraint.min;
        if (constraint.max !== undefined) prop.maximum = constraint.max;
        properties[fieldName] = prop;
      } else if (constraint.type === "select") {
        const optionIds = constraint.options.map((o) => o.id);
        const isMultiSelect = constraint.max !== undefined && constraint.max > 1;

        if (isMultiSelect) {
          properties[fieldName] = {
            type: "array",
            items: { type: "string", enum: optionIds },
            description: `Select from: ${optionIds.join(", ")}`,
            ...(constraint.min !== undefined && { minItems: constraint.min }),
            ...(constraint.max !== undefined && { maxItems: constraint.max }),
          };
        } else {
          properties[fieldName] = {
            type: "string",
            enum: optionIds,
            description: `Select one from: ${optionIds.join(", ")}`,
          };
        }
      }
    }
  }

  if (Object.keys(properties).length === 0) {
    // When any action has object data, allow the LLM to provide values.
    // The LLM sees the action's data shape in the prompt and can fill fields from context.
    const hasObjectData = actions.some(
      (a) => typeof a.data === "object" && a.data !== null && !Array.isArray(a.data),
    );
    if (hasObjectData) {
      return {
        type: "object",
        description:
          "Provide values for action data fields that need filling. Check the action's data shape in the listing above.",
      };
    }
    return { type: "object", description: "No parameters needed for these actions" };
  }

  return {
    type: "object",
    properties,
    description:
      "Parameters for the selected action. Include the required fields for your chosen action.",
  };
}

function buildBotActionTool(actions: ActionWithId[]): Tool {
  const validActionIds = actions.map((a) => a.actionId);

  return {
    name: "bot_action",
    description: "Select and execute a game action with strategic memory",
    parameters: {
      type: "object",
      properties: {
        actionId: {
          type: "string",
          enum: validActionIds,
          description: "The action ID to perform. MUST be one of the enum values.",
        },
        params: buildParamsSchema(actions),
        reasoning: {
          type: "string",
          description: "Brief explanation of why you chose this action",
        },
        strategyUpdate: {
          type: "object",
          description:
            "Update your evolving strategy for this match. Keep strategicNotes to 5-10 most relevant items.",
          properties: {
            currentPlan: {
              type: "string",
              description: "Your current multi-step plan. Update when your approach changes.",
            },
            strategicNotes: {
              type: "array",
              items: { type: "string" },
              description:
                "Durable strategic knowledge ONLY: game rules learned, opponent patterns, hidden info. " +
                "NEVER store current state - check the Game State for current values. Keep 5-10 max.",
            },
            adaptations: {
              type: "string",
              description: "How and why your strategy has evolved.",
            },
          },
          required: ["currentPlan", "strategicNotes", "adaptations"],
        },
      },
      required: ["actionId", "reasoning", "strategyUpdate"],
    },
  };
}

export interface BotStrategy {
  currentPlan: string;
  strategicNotes: string[];
  adaptations: string;
}

export interface BotActionDecision {
  action: AvailableAction;
  params: Record<string, unknown>;
  reasoning: string;
  strategyUpdate?: BotStrategy;
}

export interface BotDecisionHistoryEntry {
  playerSlot: number;
  actionName: string;
  params: Record<string, unknown>;
  success: boolean;
  resultMessage?: string;
  error?: string;
  timestamp: Date;
}

export interface BotActivityLogEntry {
  text: string;
  timestamp: Date;
}

export interface BotDecisionHistory {
  decisions: BotDecisionHistoryEntry[];
  activityLogs: BotActivityLogEntry[];
}

export const DEFAULT_BOT_HISTORY_LIMIT = 10;

const ACTIVITY_LOG_LIMIT = 20;

function buildErrorContext(recentHistory: BotDecisionHistoryEntry[], playerSlot: number): string {
  const playerFailures = recentHistory
    .filter((h) => h.playerSlot === playerSlot && !h.success)
    .slice(-3);

  return playerFailures.length > 0
    ? `\n\n**IMPORTANT - Previous Failures:**\n${playerFailures
        .map((f) => `- Action "${f.actionName}" failed: ${f.error}`)
        .join("\n")}\n\nLearn from these errors and avoid repeating them!`
    : "";
}

function buildDecisionHistoryContext(
  decisionHistory: BotDecisionHistory,
  playerSlot: number,
  historyLimit: number,
): string {
  const { decisions, activityLogs } = decisionHistory;

  const allRecentDecisions = decisions.slice(0, historyLimit * 2);
  const playerDecisions = allRecentDecisions.filter((d) => d.playerSlot === playerSlot);
  const otherPlayerDecisions = allRecentDecisions.filter((d) => d.playerSlot !== playerSlot);
  const recentLogs = activityLogs.slice(0, ACTIVITY_LOG_LIMIT);

  if (allRecentDecisions.length === 0 && recentLogs.length === 0) {
    return "";
  }

  let context = "\n\n**DECISION HISTORY (Use this to remember previous moves):**\n";

  const formatParams = (params: Record<string, unknown>): string => {
    if (Object.keys(params).length === 0) return "";
    return ` with params: ${JSON.stringify(params)}`;
  };

  if (playerDecisions.length > 0) {
    context += "\n**Your Previous Moves (most recent first):**\n";
    for (const decision of playerDecisions.slice(0, historyLimit)) {
      context += `- You performed ${decision.actionName}${formatParams(decision.params)}\n`;
    }
  }

  if (otherPlayerDecisions.length > 0) {
    context += "\n**Other Players' Recent Moves (most recent first):**\n";
    for (const decision of otherPlayerDecisions.slice(0, historyLimit)) {
      context += `- Player ${decision.playerSlot} performed ${decision.actionName}${formatParams(decision.params)}\n`;
    }
  }

  if (recentLogs.length > 0) {
    context += "\n**Recent Game Events (most recent first):**\n";
    for (const log of recentLogs) {
      context += `- ${log.text}\n`;
    }
  }

  context +=
    "\n**TIP:** Use this history to remember card positions, previous actions, and game state changes!\n";

  return context;
}

async function callLLM(
  playerSlot: number,
  userMessage: string,
  rulebook: string,
  tool: Tool,
): Promise<Awaited<ReturnType<typeof createCompletion>>> {
  const systemPrompt = await renderPrompt("BOT_COMMUNICATION");
  const maxTokens = 5000;

  let response: Awaited<ReturnType<typeof createCompletion>>;
  try {
    response = await createCompletion({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "system", content: `### Rulebook ###\n${rulebook}` },
        { role: "user", content: userMessage },
      ],
      model: MODELS.GROQ_GPT_OSS_120B,
      maxTokens,
      temperature: 0.3,
      tools: [tool],
      tool_choice: { type: "tool", name: tool.name },
      reasoningEffort: "medium",
    });
  } catch (error) {
    logger.error(`❌ LLM call failed for player ${playerSlot}:`, error);
    throw error;
  }

  const toolCall = response.message.tool_calls?.[0];
  if (!toolCall) {
    const usage = response.usage;
    if (usage && usage.completionTokens >= maxTokens * 0.95) {
      throw new Error(
        `LLM returned no tool call. Token limit likely exceeded (used ${usage.completionTokens}/${maxTokens} completion tokens).`,
      );
    } else {
      throw new Error("LLM returned no tool call");
    }
  }

  return response;
}

function parseToolCallResponse(
  response: Awaited<ReturnType<typeof createCompletion>>,
  actionsWithIds: ActionWithId[],
): BotActionDecision {
  const toolCall = response.message.tool_calls?.[0];
  if (!toolCall) {
    throw new Error("No tool call in response");
  }

  const botDecision: {
    actionId: string;
    params?: Record<string, unknown>;
    reasoning: string;
    strategyUpdate?: BotStrategy;
  } = JSON.parse(toolCall.function.arguments);

  const selectedAction = actionsWithIds.find((a) => a.actionId === botDecision.actionId);
  if (!selectedAction) {
    const validIds = actionsWithIds.map((a) => a.actionId);
    throw new Error(
      `Invalid action selected: "${botDecision.actionId}". Valid options: ${validIds.join(", ")}`,
    );
  }

  return {
    action: selectedAction,
    params: botDecision.params ?? {},
    reasoning: botDecision.reasoning,
    strategyUpdate: botDecision.strategyUpdate,
  };
}

interface MakeBotDecisionOptions {
  historyLimit?: number;
  currentStrategy?: BotStrategy;
}

/**
 * Make a bot decision by selecting an action from the available options.
 *
 * @param actions - Available actions from getActions()
 * @param gameState - The player's view of the game state (clientState)
 * @param playerSlot - The player slot making the decision
 * @param rulebook - Game rules for context
 * @param decisionHistory - Bot's decision history
 * @param options - Additional options like history limit
 */
export async function makeBotDecision(
  actions: AvailableAction[],
  gameState: Record<string, unknown>,
  playerSlot: number,
  rulebook: string,
  decisionHistory: BotDecisionHistory = { decisions: [], activityLogs: [] },
  options: MakeBotDecisionOptions = {},
): Promise<BotActionDecision> {
  if (actions.length === 0) {
    throw new Error("No actions available");
  }

  const actionsWithIds = assignActionIds(actions);
  const historyLimit = options.historyLimit ?? DEFAULT_BOT_HISTORY_LIMIT;
  const currentStrategy = options.currentStrategy;
  const historyContext = buildDecisionHistoryContext(decisionHistory, playerSlot, historyLimit);

  const failedDecisions = decisionHistory.decisions.filter((d) => !d.success);
  const errorContext = buildErrorContext(failedDecisions, playerSlot);

  const hasPrefilledActions = actions.some((a) => a.data !== undefined);
  const hasInputActions = actions.some((a) => a.input !== undefined);

  const userMessage = `${await renderPrompt("BOT_ACTION", {
    playerId: playerSlot,
    actions: actionsWithIds,
    gameState: JSON.stringify(gameState, null, 2),
    hasPrefilledActions,
    hasInputActions,
    strategy: currentStrategy,
  })}${historyContext}${errorContext}`;

  const tool = buildBotActionTool(actionsWithIds);

  const response = await callLLM(playerSlot, userMessage, rulebook, tool);
  return parseToolCallResponse(response, actionsWithIds);
}
