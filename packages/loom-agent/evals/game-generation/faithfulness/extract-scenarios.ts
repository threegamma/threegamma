import { createCompletion, MODELS, type Tool } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { Scenario } from "./types";

const TOOL_NAME = "submit_scenarios";

const scenarioTool: Tool = {
  name: TOOL_NAME,
  description: "Submit test scenario intents for the game spec.",
  parameters: {
    type: "object",
    properties: {
      scenarios: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            intent: { type: "string" },
            isCoreGameplay: { type: "boolean" },
            playerCount: { type: "number" },
          },
          required: ["id", "name", "intent", "isCoreGameplay", "playerCount"],
        },
      },
    },
    required: ["scenarios"],
  },
};

const EXTRACTION_PROMPT = `You are identifying what to test in a game. Read the spec and produce high-level test intents — each describes a gameplay behavior to verify, NOT concrete steps or values.

**Instructions:**

Produce intents that collectively cover:
1. The core game loop — a full round of normal play
2. Win/loss/draw conditions
3. Key special rules that define this game (wild cards, special moves, combos, etc.)
4. Important edge cases that are game-defining

**Mark exactly one scenario** with \`isCoreGameplay: true\` — the one that covers the core game loop.

**Maximize coverage, minimize scenarios.** Each intent should describe a multi-step flow covering several related behaviors. Prefer one broad intent with many checkpoints over many narrow intents.

Each scenario specifies how many players it needs. Use the minimum players that can exercise the described behaviors.

**Write intents as behavioral descriptions**, not implementation details. Do NOT specify:
- Concrete card values, board positions, or specific game objects
- Exact state setup or preconditions
- Step-by-step action sequences
- Expected assertion values

A testing agent with access to the game source code will plan concrete test steps from your intents.

**Do NOT:**
- Test UI-only concerns (colors, animations, layout)
- Test platform features (toasts, sounds)
- Create more than 6 scenarios

**Examples:**

For a card game:
- id: "scenario-1", name: "Core turn flow", intent: "Test a full round of play: players take turns playing matching cards, drawing when no match is available, turn passes correctly after each action, drawn cards can be played immediately if they match", isCoreGameplay: true, playerCount: 3

- id: "scenario-2", name: "Win condition and UNO call", intent: "Test that a player wins by playing their last card, that UNO must be called when down to one card, and that failing to call UNO can be challenged by opponents with a penalty", isCoreGameplay: false, playerCount: 2

For a board game:
- id: "scenario-1", name: "Piece placement and capture", intent: "Test that pieces can be placed on empty cells, that opponent pieces are captured when outflanked, scores update correctly after captures, and turns alternate between players", isCoreGameplay: true, playerCount: 2

Call the ${TOOL_NAME} tool with your scenarios.`;

export async function extractScenarios(spec: string, maxAttempts = 2): Promise<Scenario[]> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await createCompletion({
      model: MODELS.CLAUDE_4_6_SONNET,
      messages: [{ role: "user", content: `${EXTRACTION_PROMPT}\n\n**Spec:**\n${spec}` }],
      temperature: 0,
      maxTokens: 4000,
      tools: [scenarioTool],
      tool_choice: { type: "tool", name: TOOL_NAME },
    });

    const toolCall = result.message.tool_calls?.[0];
    if (!toolCall) {
      throw new Error("Scenario extraction did not return a tool call");
    }

    const parsed = JSON.parse(toolCall.function.arguments) as { scenarios?: Scenario[] };
    const scenarios = parsed.scenarios;

    if (!Array.isArray(scenarios) || scenarios.length === 0) {
      logger.warn("Scenario extraction returned no scenarios", {
        attempt,
        rawArgs: toolCall.function.arguments.slice(0, 200),
      });
      if (attempt < maxAttempts) continue;
      throw new Error("Scenario extraction returned empty result after retries");
    }

    logger.info(`Extracted ${scenarios.length} scenario intents from spec`);
    return scenarios;
  }

  throw new Error("Scenario extraction exhausted all attempts");
}
