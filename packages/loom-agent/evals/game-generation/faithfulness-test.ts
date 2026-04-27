import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getExampleGameFiles } from "@fifth-door/loom/compiler";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { initLogger } from "braintrust";
import { generateSpec } from "../../src/spec-generation";
import { EvalInfrastructure } from "../shared/infrastructure";
import { runFaithfulnessScoring } from "./faithfulness";
import { extractScenarios } from "./faithfulness/extract-scenarios";

initLogger({
  projectName: "faithfulness-scorer",
  apiKey: process.env.BRAINTRUST_API_KEY,
});

const GAME_SLUG = process.env.TEST_GAME ?? "othello";

async function main() {
  console.log(`\n=== Faithfulness Test: ${GAME_SLUG} ===\n`);

  console.log(`Loading game files for "${GAME_SLUG}"...`);
  const { files } = await getExampleGameFiles(GAME_SLUG);
  console.log(`Loaded ${Object.keys(files).length} files`);

  console.log("\nGenerating spec...");
  const spec = await generateSpec({
    messages: [{ role: "user", content: `build me a ${GAME_SLUG} game` }],
  });
  if (!spec) {
    console.error("Spec generation returned null");
    process.exit(1);
  }
  console.log(`Spec generated (${spec.length} chars)`);
  console.log("\n--- SPEC ---");
  console.log(spec);
  console.log("--- END SPEC ---\n");

  console.log("Extracting scenarios...");
  const scenarios = await extractScenarios(spec);
  console.log(`Extracted ${scenarios.length} scenario intents:`);
  for (const s of scenarios) {
    console.log(`  ${s.id}: ${s.name} (${s.playerCount}p)`);
    console.log(`    Intent: ${s.intent}`);
  }

  console.log("\nStarting faithfulness scoring...");
  const infra = new EvalInfrastructure();
  await infra.start();

  try {
    const result = await runFaithfulnessScoring({
      gameFiles: files,
      spec,
      runner: infra.createGameRunner(),
    });

    const totalSteps = result.scenarios.reduce((sum, s) => sum + s.steps.length, 0);
    const passedSteps = result.scenarios.reduce(
      (sum, s) => sum + s.steps.filter((st) => st.passed).length,
      0,
    );

    const root = await findWorkspaceRoot();
    const screenshotDir = join(root, "tmp/loom/faithfulness-test", GAME_SLUG);
    mkdirSync(screenshotDir, { recursive: true });
    for (const s of result.scenarios) {
      for (const ss of s.screenshots) {
        const filename = `${s.scenarioId}-${ss.label}-p${ss.playerId}.png`;
        writeFileSync(join(screenshotDir, filename), Buffer.from(ss.base64, "base64"));
      }
    }

    console.log(`\n=== Results ===`);
    console.log(
      `Score: ${(result.score * 100).toFixed(0)}% (${passedSteps}/${totalSteps} steps passed across ${result.scenarios.length} scenarios)`,
    );
    console.log(`Screenshots saved to: ${screenshotDir}`);
    console.log(`Screenshots captured: ${result.screenshots.length}`);

    for (const s of result.scenarios) {
      const icon = s.passed ? "PASS" : "FAIL";
      console.log(
        `\n  [${icon}] ${s.scenarioName} (${s.steps.filter((st) => st.passed).length}/${s.steps.length} steps)`,
      );
      console.log(`    Tool calls: ${s.toolCalls}`);
      if (s.error) {
        console.log(`    Error: ${s.error}`);
      }
      for (const step of s.steps) {
        const stepIcon = step.passed ? "+" : "-";
        console.log(`    [${stepIcon}] ${step.action}`);
        console.log(`        ${step.reasoning}`);
      }
    }
  } finally {
    await infra.shutdown();
  }

  console.log("\nDone.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
