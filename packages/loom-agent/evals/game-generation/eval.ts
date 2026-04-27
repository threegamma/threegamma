import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVAL_TOOLS } from "@fifth-door/agent-tools";
import { calculateCost, Eval } from "@fifth-door/inference";
import { Attachment, currentSpan, traced } from "braintrust";
import { createAgent } from "../../src/agents";
import { createAbortHandler, loadEvalConfig } from "../shared/env";
import { createEvalRunDir, saveGameFiles, saveScreenshots } from "../shared/export";
import { EvalInfrastructure } from "../shared/infrastructure";
import { loadDataset } from "./dataset";
import { runDesignScoring } from "./design";
import { runFaithfulnessScoring } from "./faithfulness";
import { type HarnessOptions, runGeneration } from "./harness";
import { logEfficiencyMetrics, scoreDesign, scoreFaithfulness, scoreGates } from "./scorers";

/**
 * Game generation eval. A dedicated Deno sidecar is spawned automatically
 * on port 4446 (configurable via EVAL_DENO_PORT) to avoid colliding with
 * the dev server's sidecar on 4445. Requires `deno` on PATH.
 *
 * Generated game files are saved to tmp/loom/game-gen-eval-{timestamp}/{game}/.
 *
 * Environment variable filters:
 *   EVAL_GAME=uno,hangman       — comma-separated game names
 *   EVAL_TRACK=A                — "A" or "B"
 *   EVAL_COMPLEXITY=low         — "low", "medium", or "high"
 *   EVAL_CONCURRENCY=2          — max parallel tasks (default 5)
 *   EVAL_MODEL=CLAUDE_4_6_SONNET — model key override
 *   EVAL_EFFORT=high            — thinking effort (low, medium, high, non-adaptive)
 *   EVAL_DISABLE_THINKING=true  — disable extended thinking
 *   EVAL_AGENT=default           — agent implementation name (default: uses modelKey/effort directly)
 *   EVAL_DENO_PORT=4446         — Deno sidecar port (default 4446)
 *   EVAL_EXPERIMENT_NAME=...   — target a specific experiment name
 *   EVAL_UPDATE=true           — append rows to existing experiment (for retries)
 *
 * From conduit top level directory, run:
 *  bun packages/loom-agent/evals/game-generation/eval.ts
 */

const config = loadEvalConfig();
const signal = createAbortHandler();
const infra = new EvalInfrastructure();

const agent = config.agentName
  ? createAgent(config.agentName, {
      modelKey: config.modelKey,
      effort: config.effort,
      disableThinking: config.disableThinking,
      tools: EVAL_TOOLS,
    })
  : undefined;

const harnessOptions: HarnessOptions = {
  agent,
  modelKey: config.modelKey,
  effort: config.effort,
  disableThinking: config.disableThinking,
  tools: EVAL_TOOLS,
  signal,
};

const inputToGameSlug = new Map<string, string>();
let evalRunDir: string | null = null;

function filteredDataset() {
  let tasks = loadDataset();

  if (process.env.EVAL_GAME) {
    const ids = new Set(process.env.EVAL_GAME.split(","));
    tasks = tasks.filter((t) => ids.has(t.metadata.game));
  }
  if (process.env.EVAL_TRACK) {
    tasks = tasks.filter((t) => t.metadata.track === process.env.EVAL_TRACK);
  }
  if (process.env.EVAL_COMPLEXITY) {
    tasks = tasks.filter((t) => t.metadata.complexity === process.env.EVAL_COMPLEXITY);
  }

  if (tasks.length === 0) {
    console.error("No tasks match the given filters.");
    process.exit(1);
  }

  const nameCounts = new Map<string, number>();
  for (const t of tasks) {
    const count = (nameCounts.get(t.metadata.game) ?? 0) + 1;
    nameCounts.set(t.metadata.game, count);
    const slug = count > 1 ? `${t.metadata.game}-${count}` : t.metadata.game;
    inputToGameSlug.set(t.input, slug);
  }

  console.log(`Running ${tasks.length} task(s): ${tasks.map((t) => t.metadata.game).join(", ")}`);
  return tasks;
}

Eval("Game Generation", {
  experimentName: config.experimentName,
  update: config.update,
  data: filteredDataset,

  task: async (input: string) => {
    if (!evalRunDir) {
      evalRunDir = await createEvalRunDir("game-gen-eval");
      console.log(`Eval output → ${evalRunDir}`);
    }

    const span = currentSpan();
    const gameSlug = inputToGameSlug.get(input);

    const generationStart = performance.now();
    const output = await traced(() => runGeneration(infra, input, harnessOptions), {
      name: "generation",
      type: "task",
    });
    const generationDurationMs = performance.now() - generationStart;
    logEfficiencyMetrics(span, output, config.modelKey, infra.modelPrices, generationDurationMs);
    if (output.spec) {
      span.log({ metadata: { spec: output.spec } });
    }

    if (output.spec && Object.keys(output.gameFiles).length > 0 && !output.error) {
      try {
        output.faithfulness = await traced(
          () =>
            runFaithfulnessScoring({
              gameFiles: output.gameFiles,
              spec: output.spec!,
              runner: infra.createGameRunner(),
              assetMap: output.assetMap,
            }),
          { name: "faithfulness", type: "score", spanAttributes: { purpose: "scorer" } },
        );
      } catch (err) {
        console.error("Faithfulness scoring failed:", err);
      }

      if (output.faithfulness?.tokenUsage) {
        const { promptTokens, completionTokens } = output.faithfulness.tokenUsage;
        const faithfulnessMetrics: Record<string, number> = {
          faithfulness_prompt_tokens: promptTokens,
          faithfulness_completion_tokens: completionTokens,
        };

        const faithfulnessPricing = infra.modelPrices.get("CLAUDE_4_6_SONNET");
        if (faithfulnessPricing) {
          faithfulnessMetrics.faithfulness_cost_usd = calculateCost(
            {
              inputTokens: promptTokens,
              outputTokens: completionTokens,
              cacheReadTokens: 0,
              cacheWriteTokens: 0,
            },
            faithfulnessPricing,
          );
        }

        span.log({ metrics: faithfulnessMetrics });
      }

      if (output.faithfulness && output.faithfulness.scenarios.length > 0) {
        try {
          output.design = await traced(
            () => runDesignScoring(output.faithfulness!, input, output.spec!),
            { name: "design", type: "score", spanAttributes: { purpose: "scorer" } },
          );
        } catch (err) {
          console.error("Design scoring failed:", err);
        }

        const coreScenario = output.faithfulness.scenarios.find((s) => s.isCoreGameplay);
        const screenshots = (coreScenario ?? output.faithfulness.scenarios[0])?.screenshots ?? [];

        if (screenshots.length > 0) {
          span.log({
            metadata: {
              design_screenshots: screenshots.slice(0, 10).map(
                (s, i) =>
                  new Attachment({
                    data: new Blob([Buffer.from(s.base64, "base64")]),
                    filename: `screenshot-${i}-${s.label}.png`,
                    contentType: "image/png",
                  }),
              ),
            },
          });
        }

        if (gameSlug && evalRunDir && screenshots.length > 0) {
          const exportPath = join(evalRunDir, gameSlug);
          const paths = saveScreenshots(exportPath, screenshots);
          span.log({ metadata: { screenshot_paths: paths } });
        }

        for (const s of output.faithfulness.scenarios) {
          s.screenshots = [];
        }
        output.faithfulness.screenshots = [];
      }
    }

    if (gameSlug) {
      if (Object.keys(output.gameFiles).length > 0) {
        const exportPath = saveGameFiles(evalRunDir!, gameSlug, output.gameFiles);
        if (output.spec) {
          writeFileSync(join(exportPath, "SPEC.md"), output.spec, "utf-8");
        }
        console.log(
          `Saved ${Object.keys(output.gameFiles).length} files for "${gameSlug}" → ${exportPath}`,
        );
      } else if (output.spec) {
        const exportPath = saveGameFiles(evalRunDir!, gameSlug, {});
        writeFileSync(join(exportPath, "SPEC.md"), output.spec, "utf-8");
      }
    }

    return output;
  },

  scores: [scoreGates, scoreFaithfulness, scoreDesign],

  maxConcurrency: config.maxConcurrency,

  metadata: {
    model: config.modelKey,
    effort: config.effort,
    disableThinking: config.disableThinking,
    agent: agent?.name ?? "default",
    description:
      "End-to-end game generation eval: completion gates, faithfulness scoring, efficiency metrics",
  },
}).then(async () => {
  await infra.shutdown();
  process.exit(0);
});
