import { logger } from "@fifth-door/logger";
import type { Player } from "@fifth-door/loom";
import { ClientBundleCompiler } from "@fifth-door/loom/compiler";
import type {
  DenoTestGameRunner,
  GameObservation,
} from "@fifth-door/loom/runtime/DenoTestGameRunner";
import { runScenario } from "./agent";
import * as browserHarness from "./browser";
import { extractScenarios } from "./extract-scenarios";
import type { FaithfulnessOutput, Scenario, ScenarioResult, Screenshot } from "./types";

function buildPlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    username: `Player ${i + 1}`,
  }));
}

interface RunFaithfulnessOptions {
  gameFiles: Record<string, string>;
  spec: string;
  runner: DenoTestGameRunner;
  assetMap?: Record<string, string>;
}

export async function runFaithfulnessScoring(
  options: RunFaithfulnessOptions,
): Promise<FaithfulnessOutput> {
  const { gameFiles, spec, runner, assetMap } = options;

  const compileResult = await runner.compile(gameFiles);

  if (!compileResult.success || !compileResult.manifest) {
    logger.error("Game does not compile for faithfulness scoring", {
      error: compileResult.error,
    });
    return { score: 0, scenarios: [], screenshots: [], extractedScenarioCount: 0 };
  }

  const compiler = new ClientBundleCompiler();
  let bundleCode: string;
  let stylesCss: string;

  try {
    const [compiledBundle, compiledStyles] = await Promise.all([
      compiler.compile(gameFiles),
      compiler.compileStyles(gameFiles),
    ]);
    if (!compiledBundle) throw new Error("Client bundle compilation returned null");
    bundleCode = compiledBundle;
    stylesCss = compiledStyles ?? "";
  } catch (err) {
    logger.error("Failed to compile client bundle for faithfulness scoring", {
      error: err instanceof Error ? err.message : String(err),
    });
    return { score: 0, scenarios: [], screenshots: [], extractedScenarioCount: 0 };
  }

  let scenarios: Awaited<ReturnType<typeof extractScenarios>>;
  try {
    scenarios = await extractScenarios(spec);
  } catch (err) {
    logger.error("Failed to extract scenarios", {
      error: err instanceof Error ? err.message : String(err),
    });
    return { score: 0, scenarios: [], screenshots: [], extractedScenarioCount: 0 };
  }

  const browser = await browserHarness.launchBrowser();

  try {
    const sessions = [];
    for (const scenario of scenarios) {
      const scenarioPlayers = buildPlayers(
        Math.max(scenario.playerCount, compileResult.manifest!.minPlayers),
      );
      const { sessionId, observation } = await runner.createSession(gameFiles, scenarioPlayers);
      sessions.push({ scenario, scenarioPlayers, sessionId, observation });
    }

    const results = await Promise.all(
      sessions.map(({ scenario, scenarioPlayers, sessionId, observation }) =>
        runSingleScenario(
          scenario,
          spec,
          gameFiles,
          browser,
          bundleCode,
          stylesCss,
          runner,
          scenarioPlayers,
          sessionId,
          observation,
          assetMap,
        ),
      ),
    );

    const allScreenshots: Screenshot[] = results.flatMap((r) => r.screenshots);
    const totalSteps = results.reduce((sum, r) => sum + r.steps.length, 0);
    const passedSteps = results.reduce((sum, r) => sum + r.steps.filter((s) => s.passed).length, 0);
    const score = totalSteps > 0 ? passedSteps / totalSteps : 0;

    logger.info("Faithfulness scoring complete", {
      scenarios: results.length,
      totalSteps,
      passedSteps,
      score: score.toFixed(2),
    });

    const promptTokens = results.reduce((sum, r) => sum + r.promptTokens, 0);
    const completionTokens = results.reduce((sum, r) => sum + r.completionTokens, 0);

    return {
      score,
      scenarios: results,
      screenshots: allScreenshots,
      extractedScenarioCount: scenarios.length,
      tokenUsage: { promptTokens, completionTokens },
    };
  } finally {
    runner.destroyAll();
    await browserHarness.closeBrowser(browser);
  }
}

async function runSingleScenario(
  scenario: Scenario,
  spec: string,
  gameFiles: Record<string, string>,
  browser: Awaited<ReturnType<typeof browserHarness.launchBrowser>>,
  bundleCode: string,
  stylesCss: string,
  runner: DenoTestGameRunner,
  players: Player[],
  sessionId: string,
  observation: GameObservation,
  assetMap?: Record<string, string>,
): Promise<ScenarioResult> {
  let page: Awaited<ReturnType<typeof browserHarness.createGamePage>> | null = null;

  try {
    page = await browserHarness.createGamePage(browser, bundleCode, stylesCss, assetMap);
    await browserHarness.pushState(page, observation, players[0].id);

    const result = await runScenario({
      scenario,
      spec,
      gameFiles,
      runner,
      sessionId,
      page,
      defaultPlayerId: players[0].id,
    });

    return result;
  } catch (err) {
    logger.error("Scenario execution failed", {
      scenarioId: scenario.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      isCoreGameplay: scenario.isCoreGameplay,
      passed: false,
      steps: [],
      screenshots: [],
      error: err instanceof Error ? err.message : String(err),
      toolCalls: 0,
      promptTokens: 0,
      completionTokens: 0,
    };
  } finally {
    if (page) await page.close();
  }
}

export type { FaithfulnessOutput, ScenarioResult, Screenshot } from "./types";
