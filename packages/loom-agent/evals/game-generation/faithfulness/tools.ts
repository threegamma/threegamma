import { logger } from "@fifth-door/logger";
import type {
  DenoTestGameRunner,
  GameObservation,
} from "@fifth-door/loom/runtime/DenoTestGameRunner";
import { tool, zodSchema } from "ai";
import type { Page } from "playwright";
import { z } from "zod";
import {
  clearPendingAction,
  type DiscoveredElement,
  discoverElements,
  waitForPendingAction,
} from "./browser";
import type { StepCategory, StepResult } from "./types";

const ACTION_WAIT_MS = 2000;

interface ObservationWithScreenshot {
  observation: GameObservation;
  screenshotBase64: string;
  elements: DiscoveredElement[];
}

function formatObservation(observation: GameObservation, elements: DiscoveredElement[]): string {
  return JSON.stringify({
    phase: observation.phase,
    complete: observation.complete,
    state: observation.state,
    clientState: observation.clientState,
    actions: observation.actions,
    results: observation.results,
    elements,
  });
}

function observationToModelOutput({ output }: { output: ObservationWithScreenshot }) {
  return {
    type: "content" as const,
    value: [
      { type: "text" as const, text: formatObservation(output.observation, output.elements) },
      { type: "image-data" as const, data: output.screenshotBase64, mediaType: "image/png" },
    ],
  };
}

interface BuildToolsOptions {
  runner: DenoTestGameRunner;
  sessionId: string;
  page: Page;
  defaultPlayerId: number;
  getCurrentViewerId: () => number;
  observeAndPush: (playerId: number) => Promise<ObservationWithScreenshot>;
  onToolCall: () => void;
  onStepResult: (result: StepResult) => void;
}

async function performInteraction(
  label: string,
  interactFn: () => Promise<void>,
  options: {
    page: Page;
    runner: DenoTestGameRunner;
    sessionId: string;
    getCurrentViewerId: () => number;
    observeAndPush: (playerId: number) => Promise<ObservationWithScreenshot>;
  },
): Promise<ObservationWithScreenshot> {
  await clearPendingAction(options.page);
  await interactFn();
  const pending = await waitForPendingAction(options.page, ACTION_WAIT_MS);
  if (pending) {
    const viewerId = options.getCurrentViewerId();
    logger.info("UI interaction triggered action", {
      interaction: label,
      actionName: pending.actionName,
      actionData: pending.data,
      playerId: viewerId,
    });
    await options.runner.takeAction(options.sessionId, viewerId, {
      name: pending.actionName,
      data: pending.data,
    });
  } else {
    logger.warn("UI interaction did not trigger action", { interaction: label });
  }
  return options.observeAndPush(options.getCurrentViewerId());
}

export function buildTools(options: BuildToolsOptions) {
  const {
    runner,
    sessionId,
    page,
    defaultPlayerId,
    getCurrentViewerId,
    observeAndPush,
    onToolCall,
    onStepResult,
  } = options;

  const interactionOptions = { page, runner, sessionId, getCurrentViewerId, observeAndPush };

  return {
    observeGame: tool<{ playerId: number }, ObservationWithScreenshot>({
      description:
        "Observe the current game state from a player's perspective. Returns server state, client-visible state, available actions, and a screenshot of the UI. Also switches the rendered view to this player — subsequent interactions will act as this player.",
      inputSchema: zodSchema(
        z.object({
          playerId: z.number().describe("Player ID to observe as"),
        }),
      ),
      execute: async ({ playerId }) => {
        onToolCall();
        return observeAndPush(playerId);
      },
      toModelOutput: observationToModelOutput,
    }),

    clickElement: tool<{ text: string }, ObservationWithScreenshot>({
      description:
        "Click a UI element by its visible text label. Use for buttons and text-labeled interactive elements. The click triggers the game's action handler; the resulting state and screenshot are returned. Actions are attributed to the player currently being observed.",
      inputSchema: zodSchema(
        z.object({
          text: z
            .string()
            .describe("Visible text of the element to click (case-insensitive substring match)"),
        }),
      ),
      execute: async ({ text }) => {
        onToolCall();
        return performInteraction(
          `clickElement("${text}")`,
          () => page.getByText(text, { exact: false }).first().click({ timeout: 3000 }),
          interactionOptions,
        );
      },
      toModelOutput: observationToModelOutput,
    }),

    clickTarget: tool<{ id: number }, ObservationWithScreenshot>({
      description:
        "Click an interactive element by its ID from the elements list. Every observation includes an 'elements' array of interactive UI elements with IDs and bounding boxes. Use this tool to click them precisely. Actions are attributed to the player currently being observed.",
      inputSchema: zodSchema(
        z.object({
          id: z.number().describe("Element ID from the elements list"),
        }),
      ),
      execute: async ({ id }) => {
        onToolCall();
        const elements = await discoverElements(page);
        const target = elements.find((el) => el.id === id);
        if (!target) {
          logger.warn("clickTarget: element not found", { id });
          return observeAndPush(getCurrentViewerId());
        }
        const cx = target.bounds.x + target.bounds.width / 2;
        const cy = target.bounds.y + target.bounds.height / 2;
        return performInteraction(
          `clickTarget(${id}: ${target.tag} "${target.text}")`,
          () => page.mouse.click(cx, cy),
          interactionOptions,
        );
      },
      toModelOutput: observationToModelOutput,
    }),

    setGameState: tool<
      { state: Record<string, unknown>; phase?: string },
      ObservationWithScreenshot
    >({
      description:
        "Set up a test scenario by patching the game state. Shallow-merge: top-level keys you send replace that value entirely; keys you omit are preserved. Returns the resulting state and a screenshot.",
      inputSchema: zodSchema(
        z.object({
          state: z
            .record(z.string(), z.unknown())
            .describe("Fields to shallow-merge into current state"),
          phase: z.string().optional().describe("Phase to set (optional)"),
        }),
      ),
      execute: async ({ state, phase }) => {
        onToolCall();
        await runner.setState(sessionId, state);
        if (phase) {
          await runner.setPhaseStack(sessionId, [phase]);
        }
        return observeAndPush(defaultPlayerId);
      },
      toModelOutput: observationToModelOutput,
    }),

    queueRandom: tool({
      description:
        "Queue specific random results for deterministic testing. The next call to the corresponding random function will return the queued value.",
      inputSchema: z.object({
        shuffleResult: z.array(z.unknown()).optional().describe("Array for next shuffle call"),
        randomIntResult: z.number().optional().describe("Number for next randomInt call"),
        randomChoiceResult: z.unknown().optional().describe("Value for next randomChoice call"),
        coinFlipResult: z.boolean().optional().describe("Boolean for next coinFlip call"),
      }),
      execute: async (input) => {
        onToolCall();
        await runner.queueRandom(sessionId, input);
        return "Random values queued.";
      },
    }),

    reportStepResult: tool({
      description:
        "Report the result for a single test step. Call once per step, immediately after judging assertions.",
      inputSchema: z.object({
        stepNumber: z.number().describe("1-based step number"),
        action: z.string().describe("What was tested"),
        passed: z.boolean().describe("Whether the game behaved correctly"),
        reasoning: z.string().describe("What you checked and whether it matched"),
        category: z
          .enum(["game_bug", "setup_error", "test_limitation"])
          .optional()
          .describe(
            "For failed steps: game_bug = game doesn't match spec, setup_error = test state was set up incorrectly, test_limitation = couldn't fully test this",
          ),
      }),
      execute: async ({ stepNumber, action, passed, reasoning, category }) => {
        onToolCall();
        const result: StepResult = { action, passed, reasoning };
        if (!passed && category) {
          result.category = category as StepCategory;
        }
        onStepResult(result);
        return `Step ${stepNumber} recorded.`;
      },
    }),
  };
}
