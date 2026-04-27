import { calculateCost, calculateImageCost, type ModelPricing } from "@fifth-door/inference";
import type { Span } from "braintrust";
import type { UsageSummary } from "../../src/usage";
import { aggregateToolCalls, buildToolMetrics, countLinesOfCode } from "../shared/scoring";
import { DIMENSIONS } from "./design/types";
import type { GenerationOutput } from "./harness";

interface Score {
  name: string;
  score: number;
  metadata?: Record<string, unknown>;
}

/**
 * Score error-loop tolerance: 1 failure is acceptable (score 1.0),
 * additional failures degrade with diminishing returns.
 * 0→1.0, 1→1.0, 2→0.5, 3→0.33, 5→0.25
 */
function errorLoopScore(failures: number): number {
  const excess = Math.max(0, failures - 1);
  return 1 / (1 + excess);
}

export function scoreGates(args: { output: GenerationOutput }): Score[] {
  const { output } = args;
  const compileFailures = output.toolFailures.compile ?? 0;
  const lintFailures = output.toolFailures.lint ?? 0;

  return [
    {
      name: "generation_complete",
      score: output.markBuiltCalled && !output.error ? 1 : 0,
      metadata: {
        markBuiltCalled: output.markBuiltCalled,
        error: output.error,
      },
    },
    {
      name: "spec_generated",
      score: output.spec != null ? 1 : 0,
    },
    {
      name: "compile_clean",
      score: errorLoopScore(compileFailures),
      metadata: { failures: compileFailures },
    },
    {
      name: "lint_clean",
      score: errorLoopScore(lintFailures),
      metadata: { failures: lintFailures },
    },
  ];
}

export function scoreFaithfulness(args: { output: GenerationOutput }): Score[] {
  const { faithfulness } = args.output;
  if (!faithfulness) {
    return [{ name: "faithfulness", score: 0, metadata: { skipped: true } }];
  }

  const totalSteps = faithfulness.scenarios.reduce((sum, s) => sum + s.steps.length, 0);
  const passedSteps = faithfulness.scenarios.reduce(
    (sum, s) => sum + s.steps.filter((st) => st.passed).length,
    0,
  );

  const allSteps = faithfulness.scenarios.flatMap((s) => s.steps);
  const gameBugFailures = allSteps.filter((st) => !st.passed && st.category === "game_bug").length;
  const setupErrorFailures = allSteps.filter(
    (st) => !st.passed && st.category === "setup_error",
  ).length;
  const testLimitationFailures = allSteps.filter(
    (st) => !st.passed && st.category === "test_limitation",
  ).length;
  const uncategorizedFailures = allSteps.filter((st) => !st.passed && !st.category).length;

  const gameBugScore =
    totalSteps > 0 ? (totalSteps - gameBugFailures - uncategorizedFailures) / totalSteps : 0;

  const scenarios = faithfulness.scenarios.map((s) => {
    const passed = s.steps.filter((st) => st.passed).length;
    const failed = s.steps.filter((st) => !st.passed);
    return {
      id: s.scenarioId,
      name: s.scenarioName,
      result: `${passed}/${s.steps.length} steps passed`,
      ...(s.error && { error: s.error }),
      ...(failed.length > 0 && {
        failures: failed.map((st) => ({
          action: st.action,
          reasoning: st.reasoning,
          ...(st.category && { category: st.category }),
        })),
      }),
    };
  });

  return [
    {
      name: "faithfulness",
      score: faithfulness.score,
      metadata: {
        scenarioCount: faithfulness.extractedScenarioCount,
        totalSteps,
        passedSteps,
        gameBugScore,
        failureBreakdown: {
          game_bug: gameBugFailures,
          setup_error: setupErrorFailures,
          test_limitation: testLimitationFailures,
          uncategorized: uncategorizedFailures,
        },
        scenarios,
      },
    },
  ];
}

export function scoreDesign(args: { output: GenerationOutput }): Score[] {
  const { design } = args.output;
  if (!design) {
    return [{ name: "design", score: 0, metadata: { skipped: true } }];
  }

  const perDimension = DIMENSIONS.map((dim) => ({
    name: `design/${dim}`,
    score: design.dimensions[dim].score / 10,
    metadata: { reasoning: design.dimensions[dim].reasoning },
  }));

  return [
    {
      name: "design",
      score: design.score,
      metadata: { screenshotCount: design.screenshotCount },
    },
    ...perDimension,
  ];
}

/**
 * Log efficiency metrics to the given Braintrust span.
 *
 * Braintrust's native metrics (prompt_tokens, completion_tokens, duration,
 * llm_calls, tool_calls, etc.) sum across all spans including faithfulness
 * and design scoring. We log generation-only counterparts so generation
 * behavior can be evaluated independently.
 */
export function logEfficiencyMetrics(
  span: Span,
  output: GenerationOutput,
  modelKey: string,
  modelPrices: Map<string, ModelPricing>,
  generationDurationMs?: number,
): void {
  const toolCallCounts = aggregateToolCalls(output.turns);
  const totalToolCalls = Object.values(toolCallCounts).reduce((a, b) => a + b, 0);
  const totalToolErrors = Object.values(output.toolFailures).reduce((a, b) => a + b, 0);

  const usage = output.usage as Partial<UsageSummary>;
  const inputTokens = usage.inputTokens ?? 0;
  const outputTokens = usage.outputTokens ?? 0;
  const cacheReadTokens = usage.cacheReadTokens ?? 0;
  const cacheWriteTokens = usage.cacheWriteTokens ?? 0;
  const reasoningTokens = usage.reasoningTokens ?? 0;

  const chatPricing = modelPrices.get(modelKey);
  const chatCost = chatPricing
    ? calculateCost({ inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }, chatPricing)
    : 0;
  const imageCost = calculateImageCost(output.imageUsage, modelPrices);

  span.log({
    metrics: {
      turns: output.turns.length,
      total_lines_of_code: countLinesOfCode(output.gameFiles),
      file_count: Object.keys(output.gameFiles).length,
      generation_cost_usd: chatCost + imageCost,

      generation_prompt_tokens: inputTokens,
      generation_completion_tokens: outputTokens,
      generation_cache_read_tokens: cacheReadTokens,
      generation_cache_write_tokens: cacheWriteTokens,
      generation_reasoning_tokens: reasoningTokens,
      generation_llm_calls: output.turns.length,
      generation_tool_calls: totalToolCalls,
      generation_tool_errors: totalToolErrors,
      ...(generationDurationMs != null && { generation_duration: generationDurationMs / 1000 }),

      ...buildToolMetrics(toolCallCounts, output.toolFailures),
    },
  });
}
