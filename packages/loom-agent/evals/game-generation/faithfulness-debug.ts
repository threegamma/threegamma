import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Player } from "@fifth-door/loom";
import { ClientBundleCompiler, getExampleGameFiles } from "@fifth-door/loom/compiler";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { initLogger, traced } from "braintrust";
import { generateSpec } from "../../src/spec-generation";
import { EvalInfrastructure } from "../shared/infrastructure";
import { runScenario } from "./faithfulness/agent";
import * as browserHarness from "./faithfulness/browser";
import { extractScenarios } from "./faithfulness/extract-scenarios";

initLogger({
  projectName: "faithfulness-scorer-debug",
  apiKey: process.env.BRAINTRUST_API_KEY,
});

const GAME_SLUG = process.env.TEST_GAME ?? "crazy8s";
const SCENARIO_INDEX = Number(process.env.SCENARIO ?? "0");

async function main() {
  console.log(`Debug: ${GAME_SLUG}, scenario index ${SCENARIO_INDEX}\n`);

  const { files } = await getExampleGameFiles(GAME_SLUG);
  console.log(`Loaded ${Object.keys(files).length} files`);

  const spec = await generateSpec({
    messages: [{ role: "user", content: `build me a ${GAME_SLUG} game` }],
  });
  if (!spec) {
    console.error("Spec generation returned null");
    process.exit(1);
  }
  console.log(`Spec: ${spec.length} chars`);

  const scenarios = await extractScenarios(spec);
  console.log(`Extracted ${scenarios.length} scenarios`);
  for (const s of scenarios) {
    console.log(`  ${s.id}: ${s.name} (${s.playerCount}p)`);
  }

  const scenario = scenarios[SCENARIO_INDEX];
  if (!scenario) {
    console.error(`Scenario index ${SCENARIO_INDEX} out of range (${scenarios.length} available)`);
    process.exit(1);
  }
  console.log(`\nRunning: ${scenario.name}\n`);

  const infra = new EvalInfrastructure();
  await infra.start();

  try {
    const result = await traced(
      async (span) => {
        span.log({
          input: { game: GAME_SLUG, scenario: scenario.name, spec },
          metadata: { intent: scenario.intent },
        });

        const runner = infra.createGameRunner();
        const compileResult = await runner.compile(files);
        if (!compileResult.success) throw new Error(`Compile failed: ${compileResult.error}`);

        const compiler = new ClientBundleCompiler();
        const [bundleCode, stylesCss] = await Promise.all([
          compiler.compile(files),
          compiler.compileStyles(files),
        ]);

        const players: Player[] = Array.from(
          { length: Math.max(scenario.playerCount, compileResult.manifest!.minPlayers) },
          (_, i) => ({ id: i + 1, username: `Player ${i + 1}` }),
        );

        const { sessionId, observation } = await runner.createSession(files, players);
        const browser = await browserHarness.launchBrowser();
        const page = await browserHarness.createGamePage(
          browser,
          bundleCode ?? "",
          stylesCss ?? "",
        );
        await browserHarness.pushState(page, observation, players[0].id);

        const elements = await browserHarness.discoverElements(page);
        console.log(`Initial elements: ${elements.length}`);
        for (const el of elements) {
          console.log(
            `  [${el.id}] <${el.tag}> "${el.text}" at (${el.bounds.x},${el.bounds.y} ${el.bounds.width}x${el.bounds.height})`,
          );
        }

        const scenarioResult = await runScenario({
          scenario,
          spec,
          gameFiles: files,
          runner,
          sessionId,
          page,
          defaultPlayerId: players[0].id,
        });

        span.log({
          output: {
            passed: scenarioResult.passed,
            steps: scenarioResult.steps,
            toolCalls: scenarioResult.toolCalls,
            error: scenarioResult.error,
          },
        });

        await page.close();
        await browserHarness.closeBrowser(browser);
        runner.destroyAll();

        return scenarioResult;
      },
      { name: `faithfulness-debug/${GAME_SLUG}/${scenario.id}` },
    );

    const root = await findWorkspaceRoot();
    const screenshotDir = join(root, "tmp/loom/faithfulness-debug", GAME_SLUG);
    mkdirSync(screenshotDir, { recursive: true });
    for (const ss of result.screenshots) {
      const filename = `${result.scenarioId}-${ss.label}-p${ss.playerId}.png`;
      writeFileSync(join(screenshotDir, filename), Buffer.from(ss.base64, "base64"));
    }

    const icon = result.passed ? "PASS" : "FAIL";
    console.log(
      `\n[${icon}] ${result.scenarioName} (${result.steps.filter((s) => s.passed).length}/${result.steps.length} steps, ${result.toolCalls} tool calls)`,
    );
    if (result.error) console.log(`  Error: ${result.error}`);
    for (const step of result.steps) {
      console.log(`  [${step.passed ? "+" : "-"}] ${step.action}`);
      console.log(`      ${step.reasoning}`);
    }
    console.log(`\nScreenshots: ${screenshotDir}`);
  } finally {
    await infra.shutdown();
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
