import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type { Game, GameState } from "../src/sdk";
import { CoverageCollector } from "../src/simulation/coverage";
import type { SimulationHarness } from "../src/simulation/harness";
import { printReport } from "../src/simulation/report";
import type { SimulationReport } from "../src/simulation/types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAMES_DIR = path.resolve(__dirname, "../src/games");

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--help")) {
    console.log(`Usage: bun run simulate [game...] [options]

Arguments:
  game                  One or more game slugs (e.g. "wordle hangman"). Omit to run all games with harnesses.

Options:
  -n, --count <N>       Number of simulations per game (default: 100)
  --max-turns <N>       Max turns per simulation (overrides harness default)`);
    process.exit(0);
  }

  const count = parseIntFlag(args, ["-n", "--count"]) ?? 100;
  const maxTurns = parseIntFlag(args, ["--max-turns"]);

  // All positional args (not flags) are game filters
  const gameFilters = args.filter((a) => !a.startsWith("-") && !isValueOfFlag(args, a));

  const slugs = gameFilters.length > 0 ? gameFilters : discoverHarnesses();

  if (slugs.length === 0) {
    console.error("No games with simulation harnesses found.");
    process.exit(1);
  }

  const reports: SimulationReport[] = [];
  const overallStart = performance.now();

  for (let i = 0; i < slugs.length; i++) {
    const slug = slugs[i];

    if (i > 0) {
      console.log(`\n${"=".repeat(60)}\n`);
    }

    const report = await runGame(slug, { count, maxTurns });
    if (report) {
      reports.push(report);
    }
  }

  const overallDurationMs = performance.now() - overallStart;

  if (reports.length > 1) {
    printSummary(reports, overallDurationMs);
  }

  process.exit(0);
}

function discoverHarnesses(): string[] {
  const slugs: string[] = [];

  for (const entry of fs.readdirSync(GAMES_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const harnessPath = path.join(GAMES_DIR, entry.name, "simulation-harness.ts");
    if (fs.existsSync(harnessPath)) {
      slugs.push(entry.name);
    }
  }

  return slugs.sort();
}

/**
 * Import a game's source files directly (bypassing the compiler/bundler) so V8 coverage
 * data maps to the original TypeScript source files.
 */
async function loadGameDirect(slug: string): Promise<Game<GameState>> {
  const indexPath = path.resolve(GAMES_DIR, `${slug}/index.ts`);
  const mod: Record<string, unknown> = await import(indexPath);
  const game = Object.values(mod).find(
    (v): v is Game<GameState> =>
      typeof v === "object" && v !== null && "manifest" in v && "runtime" in v,
  );
  if (!game) throw new Error(`No Game export found in ${indexPath}`);
  return game;
}

async function runGame(
  slug: string,
  opts: {
    count: number;
    maxTurns?: number;
  },
): Promise<SimulationReport | null> {
  // Start coverage before loading game files so all game code is instrumented from scratch.
  const collector = new CoverageCollector();
  await collector.start();

  console.log(`Loading game: ${slug}...`);
  const game = await loadGameDirect(slug);

  const harnessPath = path.resolve(GAMES_DIR, `${slug}/simulation-harness.ts`);

  // biome-ignore lint: dynamic import requires any-typed constructor
  let HarnessClass: new (game: any) => SimulationHarness;
  try {
    const module = await import(harnessPath);
    HarnessClass = module.default;
  } catch (err) {
    console.error(`Failed to load harness from ${harnessPath}`);
    console.error(err instanceof Error ? err.message : err);
    return null;
  }

  const harness = new HarnessClass(game);
  const { minPlayers, maxPlayers } = game.manifest;
  const playerRange = minPlayers === maxPlayers ? `${minPlayers}` : `${minPlayers}-${maxPlayers}`;

  console.log(
    `Running ${opts.count} simulations of "${game.manifest.name}" (${playerRange} players)...`,
  );
  console.log();

  const report = await harness.run(opts.count, {
    maxTurns: opts.maxTurns,
  });

  report.gameCoverage = await collector.collect();

  printReport(report);

  return report;
}

function printSummary(reports: SimulationReport[], overallDurationMs: number) {
  console.log(`\n${"=".repeat(60)}`);
  console.log("  SUMMARY");
  console.log("=".repeat(60));
  console.log();

  // Column widths
  const nameWidth = Math.max(12, ...reports.map((r) => r.gameName.length)) + 2;

  // Header
  const header = [
    "Game".padEnd(nameWidth),
    "N".padStart(5),
    "Completed".padStart(10),
    "Errors".padStart(7),
    "Stuck".padStart(6),
    "MaxTrn".padStart(7),
    "DeadEnd".padStart(8),
    "Phases".padStart(7),
    "Hdlr%".padStart(6),
    "Fn%".padStart(4),
    "Br%".padStart(4),
    "AvgTrn".padStart(7),
    "Avg/Run".padStart(8),
    "Time".padStart(8),
  ].join("  ");
  console.log(`  ${header}`);
  console.log(`  ${"─".repeat(header.length)}`);

  for (const r of reports) {
    const total = r.simulationCount;
    const completed = r.outcomes.completed ?? 0;
    const errors = r.outcomes.error ?? 0;
    const stuck = r.outcomes.stuck ?? 0;
    const maxTurns = r.outcomes.max_turns ?? 0;
    const deadEnd = r.outcomes.dead_end ?? 0;
    const phases = r.phaseCoverage.size;
    const avgPerRun = formatDuration(r.durationStats.mean);
    const timeStr = formatDuration(r.totalDurationMs);

    const pct = (n: number) => (total > 0 ? `${Math.round((n / total) * 100)}%` : "-");

    // Compute game code coverage percentages from gameCoverage if available.
    // Exclude simulation-harness.ts (same filter as printGameCoverage).
    let fnPctStr = "-";
    let brPctStr = "-";
    if (r.gameCoverage) {
      const files = r.gameCoverage.files.filter((f) => !f.path.endsWith("simulation-harness.ts"));
      const totalFns = files.reduce((s, f) => s + f.functions.length, 0);
      const calledFns = files.reduce(
        (s, f) => s + f.functions.filter((fn) => fn.callCount > 0).length,
        0,
      );
      const totalBr = files.reduce(
        (s, f) => s + f.functions.reduce((a, fn) => a + (fn.totalBlocks - fn.noiseBlocks), 0),
        0,
      );
      const covBr = files.reduce(
        (s, f) => s + f.functions.reduce((a, fn) => a + (fn.totalBlocks - fn.uncoveredBlocks), 0),
        0,
      );
      fnPctStr = totalFns > 0 ? `${Math.round((calledFns / totalFns) * 100)}%` : "-";
      brPctStr = totalBr > 0 ? `${Math.round((covBr / totalBr) * 100)}%` : "-";
    }

    const row = [
      r.gameName.padEnd(nameWidth),
      String(total).padStart(5),
      pct(completed).padStart(10),
      (errors > 0 ? pct(errors) : "-").padStart(7),
      (stuck > 0 ? pct(stuck) : "-").padStart(6),
      (maxTurns > 0 ? pct(maxTurns) : "-").padStart(7),
      (deadEnd > 0 ? pct(deadEnd) : "-").padStart(8),
      String(phases).padStart(7),
      `${r.handlerCoveragePct}%`.padStart(6),
      fnPctStr.padStart(4),
      brPctStr.padStart(4),
      String(r.avgTurns).padStart(7),
      avgPerRun.padStart(8),
      timeStr.padStart(8),
    ].join("  ");

    console.log(`  ${row}`);
  }

  console.log();

  const totalSims = reports.reduce((sum, r) => sum + r.simulationCount, 0);
  const totalCompleted = reports.reduce((sum, r) => sum + (r.outcomes.completed ?? 0), 0);
  const totalErrors = reports.reduce((sum, r) => sum + (r.outcomes.error ?? 0), 0);

  console.log(`  Total: ${totalSims} simulations across ${reports.length} games`);
  console.log(
    `  Completed: ${totalCompleted}/${totalSims} (${Math.round((totalCompleted / totalSims) * 100)}%)`,
  );
  if (totalErrors > 0) {
    console.log(`  Errors: ${totalErrors}`);
  }
  console.log(`  Total time: ${formatDuration(overallDurationMs)}`);
  console.log();
}

function formatDuration(ms: number): string {
  if (ms < 1) return `${ms.toFixed(2)}ms`;
  if (ms < 1000) return `${ms.toFixed(1)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function parseIntFlag(args: string[], flags: string[]): number | undefined {
  for (const flag of flags) {
    const idx = args.indexOf(flag);
    if (idx !== -1 && idx + 1 < args.length) {
      const val = Number.parseInt(args[idx + 1], 10);
      if (!Number.isNaN(val)) return val;
    }
  }
  return undefined;
}

const FLAG_WITH_VALUE = ["-n", "--count", "--max-turns"];

function isValueOfFlag(args: string[], arg: string): boolean {
  const idx = args.indexOf(arg);
  if (idx <= 0) return false;
  return FLAG_WITH_VALUE.includes(args[idx - 1]);
}

main().catch((err) => {
  console.error("Simulation failed:", err);
  process.exit(1);
});
