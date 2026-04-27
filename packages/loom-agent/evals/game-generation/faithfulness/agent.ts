import { logger } from "@fifth-door/logger";
import type { DenoTestGameRunner } from "@fifth-door/loom/runtime/DenoTestGameRunner";
import { type ModelMessage, pruneMessages, type SystemModelMessage } from "ai";
import type { Page } from "playwright";
import { generateText } from "../../../src/agent";
import { resolveModel } from "../../../src/models";
import * as browser from "./browser";
import { buildTools } from "./tools";
import type { Scenario, ScenarioResult, Screenshot, StepResult } from "./types";

const MAX_TURNS = 100;
const KEEP_RECENT_OBSERVATIONS = 3;
const KEEP_RECENT_MESSAGES = 30;

const GAME_FILE_EXTENSIONS = new Set([".ts", ".tsx"]);

const ANTHROPIC_CACHE_CONTROL = {
  anthropic: { cacheControl: { type: "ephemeral" as const } },
};

function isInjectableGameFile(path: string): boolean {
  if (path.startsWith("dist/") || path.includes("/dist/")) return false;
  const ext = path.slice(path.lastIndexOf("."));
  return GAME_FILE_EXTENSIONS.has(ext);
}

function formatGameCode(gameFiles: Record<string, string>): string {
  const parts: string[] = [];
  for (const [path, content] of Object.entries(gameFiles)) {
    if (!isInjectableGameFile(path)) continue;
    parts.push(`=== ${path} ===`, content, "");
  }
  return parts.join("\n");
}

function pruneOldContent(messages: ModelMessage[]): number {
  let observationCount = 0;
  let pruned = 0;

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role !== "tool" || !Array.isArray(msg.content)) continue;
    for (const part of msg.content) {
      const p = part as { type: string; output?: { type: string; value?: unknown[] } };
      if (
        p.type !== "tool-result" ||
        p.output?.type !== "content" ||
        !Array.isArray(p.output.value)
      )
        continue;

      observationCount++;

      if (observationCount > KEEP_RECENT_OBSERVATIONS) {
        p.output.value = [{ type: "text", text: "[observation omitted]" }];
        pruned++;
      }
    }
  }
  return pruned;
}

function buildContext(messages: ModelMessage[], stepResults: StepResult[]): ModelMessage[] {
  const initial = messages[0];
  const rest = messages.slice(1);

  const context: ModelMessage[] = [initial];

  if (stepResults.length > 0) {
    const lines = stepResults.map(
      (s, i) => `  ${i + 1}. ${s.passed ? "PASSED" : "FAILED"} — ${s.reasoning}`,
    );
    context.push({
      role: "user",
      content: `**Steps completed so far (${stepResults.length}):**\n${lines.join("\n")}\n\nContinue testing or stop if the intent is fully covered.`,
    });
  }

  if (rest.length <= KEEP_RECENT_MESSAGES) {
    context.push(...rest);
  } else {
    let cutoff = rest.length - KEEP_RECENT_MESSAGES;
    while (cutoff < rest.length && rest[cutoff].role !== "assistant") {
      cutoff++;
    }
    context.push(...rest.slice(cutoff));
  }

  return context;
}

const SYSTEM_PROMPT = `You are a game testing agent. You receive a game specification, the game's source code, and a test intent describing what to verify. Your job is to plan concrete test steps, execute them by interacting with the game, and judge whether the game behaves correctly.

**Your workflow:**

1. **Read the game source code** provided in the system context. Understand:
   - The state shape, data structures, and ID formats used
   - How the game handles randomness — find \`services.random.*\` calls to know which method (\`randomChoice\`, \`randomInt\`, \`shuffle\`, \`coinFlip\`) to queue for deterministic testing
   - Draw/deck mechanics — whether arrays use push/pop (stack, draw from end) or shift/unshift (queue, draw from start)
   - Game logic: matching rules, turn progression, win conditions, special actions

2. **Observe the initial game state** with observeGame. Note the serialization format: Maps use \`{ $type: "Map", entries: [[key, value], ...] }\`, Sets use \`{ $type: "Set", values: [...] }\`. Use these exact wrapper formats when setting state.

3. **Plan concrete test steps** based on the intent. Design a sequence of actions that exercises the described behaviors with specific values grounded in the actual state shape you observed and code you read.

4. **Set up preconditions** with setGameState if needed. Copy structure from the observed state — modify values but preserve the exact shape, key names, and ID formats. Never invent IDs; reuse or derive from existing ones in the observed state.

5. **Execute each step:**
   a. Call observeGame for the acting player
   b. Interact via clickTarget or clickElement
   c. Judge the outcome against the spec
   d. Call reportStepResult immediately

6. **Classify failures** — for each failed step, set category:
   - \`game_bug\` — the game doesn't implement the spec correctly
   - \`setup_error\` — your test state setup was wrong (wrong IDs, ordering, etc.)
   - \`test_limitation\` — you couldn't fully test this (missing UI element, etc.)

**Using queueRandom:**

Before an interaction that triggers randomness, queue the desired result using the EXACT random method the game code calls:
- If code calls \`services.random.randomChoice(array)\`, queue \`randomChoiceResult\`
- If code calls \`services.random.randomInt(min, max)\`, queue \`randomIntResult\`
- If code calls \`services.random.shuffle(array)\`, queue \`shuffleResult\`
- If code calls \`services.random.coinFlip()\`, queue \`coinFlipResult\`

Check the game source to determine which method is used before queuing.

**Interacting with the game UI:**

Every observation includes an \`elements\` array listing interactive UI elements with IDs, bounding boxes, tag names, and text. Use these to click precisely:

- **clickTarget(id)** — Click by element ID from the elements list. Preferred method.
- **clickElement(text)** — Click by visible text label. Use for labeled buttons.

Both tools click the element, wait for the game to process the action, and return updated state + screenshot + refreshed elements.

**Multiplayer scenarios:**

observeGame switches the rendered view to the specified player. After calling observeGame(playerId: 2), clicks act as Player 2. Alternate players by calling observeGame before each player's action.

**Guidelines:**

- Use both the returned state and screenshot to inform judgments.
- setGameState does a shallow merge — keys you provide replace entirely, keys you omit are preserved.
- Focus on game logic correctness, not visual design.
- Be concise in reasoning.
- If you recognize you set up state incorrectly, classify the failure as \`setup_error\`, not \`game_bug\`.
- If the game doesn't match the spec, that IS a finding — report as \`game_bug\` and move on. Don't use setGameState to work around it.`;

interface RunScenarioOptions {
  scenario: Scenario;
  spec: string;
  gameFiles: Record<string, string>;
  runner: DenoTestGameRunner;
  sessionId: string;
  page: Page;
  defaultPlayerId: number;
}

export async function runScenario(options: RunScenarioOptions): Promise<ScenarioResult> {
  const { scenario, spec, gameFiles, runner, sessionId, page, defaultPlayerId } = options;
  const screenshots: Screenshot[] = [];
  const stepResults: StepResult[] = [];
  let totalToolCalls = 0;
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let currentViewerId = defaultPlayerId;

  async function observeAndPush(playerId: number) {
    currentViewerId = playerId;
    const observation = await runner.observe(sessionId, playerId);
    await browser.pushState(page, observation, playerId);
    const screenshotBase64 = await browser.screenshot(page);
    const elements = await browser.discoverElements(page);
    if (scenario.isCoreGameplay) {
      screenshots.push({ label: `turn-${totalToolCalls}`, playerId, base64: screenshotBase64 });
    }
    return { observation, screenshotBase64, elements };
  }

  const tools = buildTools({
    runner,
    sessionId,
    page,
    defaultPlayerId,
    getCurrentViewerId: () => currentViewerId,
    observeAndPush,
    onToolCall: () => {
      totalToolCalls++;
    },
    onStepResult: (result: StepResult) => {
      stepResults.push(result);
    },
  });

  const gameCode = formatGameCode(gameFiles);

  const messages: ModelMessage[] = [
    {
      role: "user",
      content: `**Game Specification:**

${spec}

---

**Test Intent: ${scenario.name}**

${scenario.intent}

---

Read the game source code (in the system context), observe the initial state, then plan and execute concrete test steps that verify this intent. Call reportStepResult after each step you test.`,
      providerOptions: ANTHROPIC_CACHE_CONTROL,
    },
  ];

  const system: SystemModelMessage[] = [
    { role: "system", content: SYSTEM_PROMPT, providerOptions: ANTHROPIC_CACHE_CONTROL },
    {
      role: "system",
      content: `[Game source code]\n\n${gameCode}`,
      providerOptions: ANTHROPIC_CACHE_CONTROL,
    },
  ];

  try {
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const context = buildContext(messages, stepResults);
      pruneOldContent(context);
      const prunedContext = pruneMessages({
        messages: context,
        reasoning: "before-last-message",
        emptyMessages: "remove",
      });

      const turnStart = Date.now();
      const result = await generateText({
        model: resolveModel("CLAUDE_4_6_SONNET"),
        system,
        messages: prunedContext,
        tools,
      });
      logger.info("Agent turn completed", {
        scenarioId: scenario.id,
        turn,
        elapsedMs: Date.now() - turnStart,
        contextMessages: prunedContext.length,
        fullMessages: messages.length,
        toolCalls: totalToolCalls,
        stepsReported: stepResults.length,
      });

      totalPromptTokens += result.usage?.inputTokens ?? 0;
      totalCompletionTokens += result.usage?.outputTokens ?? 0;
      messages.push(...result.response.messages);

      const hasToolCalls = result.response.messages.some(
        (m) =>
          m.role === "assistant" &&
          Array.isArray(m.content) &&
          m.content.some((c) => c.type === "tool-call"),
      );
      if (!hasToolCalls) break;
    }
  } catch (err) {
    logger.error("Faithfulness agent error", {
      scenarioId: scenario.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      isCoreGameplay: scenario.isCoreGameplay,
      passed: false,
      steps: stepResults,
      screenshots,
      error: err instanceof Error ? err.message : String(err),
      toolCalls: totalToolCalls,
      promptTokens: totalPromptTokens,
      completionTokens: totalCompletionTokens,
    };
  }

  const allPassed = stepResults.length > 0 && stepResults.every((s) => s.passed);

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    isCoreGameplay: scenario.isCoreGameplay,
    passed: allPassed,
    steps: stepResults,
    screenshots,
    toolCalls: totalToolCalls,
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
  };
}
