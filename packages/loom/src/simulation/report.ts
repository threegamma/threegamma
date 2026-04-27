import type { GameCoverage } from "./coverage";
import type {
  DeadEndGroup,
  ErrorGroup,
  PhaseHandlerCoverage,
  PhaseHandlerName,
  PhaseInteractionCoverage,
  PhaseMetadata,
  SimulationOutcome,
  SimulationReport,
  SimulationResult,
} from "./types";

/**
 * Aggregate individual simulation results into a report.
 */
export function aggregateReport(
  gameName: string,
  results: SimulationResult[],
  totalDurationMs: number,
  phaseMeta?: PhaseMetadata,
): SimulationReport {
  const outcomes: Record<SimulationOutcome, number> = {
    completed: 0,
    max_turns: 0,
    error: 0,
    dead_end: 0,
    stuck: 0,
  };

  const playerOutcomes = new Map<number, Record<string, number>>();
  const phaseCoverage = new Map<string, number>();
  const phaseTransitions = new Map<string, number>();
  const errorMap = new Map<string, ErrorGroup>();
  const deadEndMap = new Map<string, number>();
  const deadEndTurns = new Map<string, number[]>();
  const deadEndLastActions = new Map<string, Map<string, number>>();
  const stuckPhases = new Map<string, number>();
  let stuckCount = 0;

  const completedTurns: number[] = [];
  const allTurns: number[] = [];
  const allDurations: number[] = [];

  for (const result of results) {
    allDurations.push(result.durationMs);
    allTurns.push(result.turnCount);
    outcomes[result.outcome]++;

    // Turn stats for completed sims
    if (result.outcome === "completed") {
      completedTurns.push(result.turnCount);
    }

    // Player outcomes
    if (result.results) {
      for (const pr of result.results) {
        const slot = pr.playerId;
        if (!playerOutcomes.has(slot)) {
          playerOutcomes.set(slot, {});
        }
        const counts = playerOutcomes.get(slot)!;
        counts[pr.outcome] = (counts[pr.outcome] ?? 0) + 1;
      }
    }

    // Phase coverage
    const visitedPhases = new Set(result.phaseHistory);
    for (const phase of visitedPhases) {
      phaseCoverage.set(phase, (phaseCoverage.get(phase) ?? 0) + 1);
    }

    // Phase transitions
    for (let i = 1; i < result.phaseHistory.length; i++) {
      const key = `${result.phaseHistory[i - 1]} -> ${result.phaseHistory[i]}`;
      phaseTransitions.set(key, (phaseTransitions.get(key) ?? 0) + 1);
    }

    // Errors
    if (result.error) {
      const existing = errorMap.get(result.error.message);
      if (existing) {
        existing.count++;
      } else {
        errorMap.set(result.error.message, {
          message: result.error.message,
          count: 1,
          exampleTurn: result.error.turn,
          examplePhase: result.error.phase,
        });
      }
    }

    // Dead ends
    if (result.outcome === "dead_end") {
      const phase = result.phaseHistory[result.phaseHistory.length - 1] ?? "unknown";
      deadEndMap.set(phase, (deadEndMap.get(phase) ?? 0) + 1);

      if (!deadEndTurns.has(phase)) deadEndTurns.set(phase, []);
      deadEndTurns.get(phase)!.push(result.turnCount);

      if (!deadEndLastActions.has(phase)) deadEndLastActions.set(phase, new Map());
      const lastAct = result.actionHistory[result.actionHistory.length - 1];
      if (lastAct) {
        const key =
          lastAct.type === "action" ? (lastAct.actionName ?? "?") : (lastAct.inputId ?? "?");
        const actMap = deadEndLastActions.get(phase)!;
        actMap.set(key, (actMap.get(key) ?? 0) + 1);
      }
    }

    // Stuck
    if (result.outcome === "stuck") {
      stuckCount++;
      const phase = result.phaseHistory[result.phaseHistory.length - 1] ?? "unknown";
      stuckPhases.set(phase, (stuckPhases.get(phase) ?? 0) + 1);
    }
  }

  // Compute turn stats
  let turnStats: SimulationReport["turnStats"];
  if (completedTurns.length > 0) {
    completedTurns.sort((a, b) => a - b);
    const sum = completedTurns.reduce((a, b) => a + b, 0);
    turnStats = {
      min: completedTurns[0],
      max: completedTurns[completedTurns.length - 1],
      median: percentile(completedTurns, 50),
      p95: percentile(completedTurns, 95),
      mean: Math.round((sum / completedTurns.length) * 10) / 10,
    };
  }

  const avgTurns =
    allTurns.length > 0
      ? Math.round((allTurns.reduce((a, b) => a + b, 0) / allTurns.length) * 10) / 10
      : 0;

  // Compute duration stats
  allDurations.sort((a, b) => a - b);
  const durSum = allDurations.reduce((a, b) => a + b, 0);
  const durationStats = {
    min: Math.round(allDurations[0] * 100) / 100,
    max: Math.round(allDurations[allDurations.length - 1] * 100) / 100,
    median: Math.round(percentile(allDurations, 50) * 100) / 100,
    p95: Math.round(percentile(allDurations, 95) * 100) / 100,
    mean: Math.round((durSum / allDurations.length) * 100) / 100,
  };

  // Convert maps to sorted arrays
  const deadEnds: DeadEndGroup[] = Array.from(deadEndMap.entries())
    .map(([phase, count]) => {
      const turns = (deadEndTurns.get(phase) ?? []).sort((a, b) => a - b);
      const turnStats = {
        min: turns[0] ?? 0,
        median: percentile(turns, 50),
        max: turns[turns.length - 1] ?? 0,
      };
      return { phase, count, turnStats, lastActions: deadEndLastActions.get(phase) ?? new Map() };
    })
    .sort((a, b) => b.count - a.count);

  const errors: ErrorGroup[] = Array.from(errorMap.values()).sort((a, b) => b.count - a.count);

  // --- Coverage analysis ---
  const interactionCoverage = new Map<string, PhaseInteractionCoverage>();
  for (const result of results) {
    for (const record of result.actionHistory) {
      if (!interactionCoverage.has(record.phase)) {
        interactionCoverage.set(record.phase, { actions: new Map(), inputs: new Map() });
      }
      const cov = interactionCoverage.get(record.phase)!;
      if (record.type === "action" && record.actionName) {
        cov.actions.set(record.actionName, (cov.actions.get(record.actionName) ?? 0) + 1);
      } else if (record.type === "input" && record.inputId) {
        cov.inputs.set(record.inputId, (cov.inputs.get(record.inputId) ?? 0) + 1);
      }
    }
  }

  const allPhases = phaseMeta?.allPhases ?? [];
  const unvisitedPhases = allPhases.filter((p) => !phaseCoverage.has(p));

  const handlerCoverage = new Map<string, PhaseHandlerCoverage>();
  if (phaseMeta) {
    const exercisedHandlers = new Map<string, Set<PhaseHandlerName>>();
    for (const phase of allPhases) {
      exercisedHandlers.set(phase, new Set());
    }

    for (const phase of phaseCoverage.keys()) {
      if (!exercisedHandlers.has(phase)) exercisedHandlers.set(phase, new Set());
      const defined = phaseMeta.handlers[phase] ?? [];
      if (defined.includes("onEnter")) exercisedHandlers.get(phase)!.add("onEnter");
    }

    for (const result of results) {
      for (const record of result.actionHistory) {
        const set = exercisedHandlers.get(record.phase);
        if (!set) continue;
        const defined = phaseMeta.handlers[record.phase] ?? [];
        if (defined.includes("onAction")) set.add("onAction");
      }
    }

    for (const phase of allPhases) {
      const defined = phaseMeta.handlers[phase] ?? [];
      const exercised = Array.from(exercisedHandlers.get(phase) ?? []);
      handlerCoverage.set(phase, { defined, exercised });
    }
  }

  let handlerCoveragePct = 100;
  if (handlerCoverage.size > 0) {
    let totalDefined = 0;
    let totalExercised = 0;
    for (const cov of handlerCoverage.values()) {
      totalDefined += cov.defined.length;
      totalExercised += cov.exercised.length;
    }
    handlerCoveragePct = totalDefined > 0 ? Math.round((totalExercised / totalDefined) * 100) : 100;
  }

  return {
    gameName,
    simulationCount: results.length,
    totalDurationMs,
    outcomes,
    avgTurns,
    turnStats,
    durationStats,
    playerOutcomes,
    phaseCoverage,
    phaseTransitions,
    deadEnds,
    errors,
    stuckCount,
    stuckPhases,
    unvisitedPhases,
    handlerCoverage,
    handlerCoveragePct,
    interactionCoverage,
  };
}

/**
 * Print a simulation report to console.
 */
export function printReport(report: SimulationReport): void {
  const { gameName, simulationCount, totalDurationMs, outcomes, turnStats } = report;

  console.log();
  console.log(`${"=".repeat(60)}`);
  console.log(`  Simulation Report: ${gameName}`);
  console.log(`${"=".repeat(60)}`);
  console.log();
  console.log(
    `  ${simulationCount} simulations in ${(totalDurationMs / 1000).toFixed(1)}s (${Math.round(simulationCount / (totalDurationMs / 1000))}/s)`,
  );
  console.log();

  // Duration stats
  const ds = report.durationStats;
  console.log("  Per-Sim Duration (ms):");
  console.log(
    `    min: ${ds.min}  max: ${ds.max}  median: ${ds.median}  p95: ${ds.p95}  mean: ${ds.mean}`,
  );
  console.log();

  // Outcomes
  console.log("  Outcomes:");
  const maxCount = Math.max(...Object.values(outcomes));
  const barWidth = 30;
  for (const [outcome, count] of Object.entries(outcomes) as [string, number][]) {
    if (count === 0) continue;
    const pct = ((count / simulationCount) * 100).toFixed(1);
    const bar = "#".repeat(Math.round((count / maxCount) * barWidth));
    console.log(
      `    ${outcome.padEnd(12)} ${String(count).padStart(6)}  ${pct.padStart(5)}%  ${bar}`,
    );
  }
  console.log();

  // Turn stats
  if (turnStats) {
    console.log("  Turn Stats (completed):");
    console.log(
      `    min: ${turnStats.min}  max: ${turnStats.max}  median: ${turnStats.median}  p95: ${turnStats.p95}  mean: ${turnStats.mean}`,
    );
    console.log();
  }

  // Player outcomes
  if (report.playerOutcomes.size > 0) {
    console.log("  Player Outcomes:");
    for (const [slot, counts] of report.playerOutcomes) {
      const parts = Object.entries(counts)
        .map(([outcome, count]) => `${outcome}: ${count}`)
        .join(", ");
      console.log(`    Player ${slot}: ${parts}`);
    }
    console.log();
  }

  // Phase coverage
  if (report.phaseCoverage.size > 0) {
    console.log("  Phase Coverage:");
    const sortedPhases = Array.from(report.phaseCoverage.entries()).sort((a, b) => b[1] - a[1]);
    for (const [phase, count] of sortedPhases) {
      const pct = ((count / simulationCount) * 100).toFixed(1);
      const flag = count / simulationCount < 0.05 ? "  [RARE]" : "";
      console.log(`    ${phase.padEnd(24)} ${pct.padStart(5)}%${flag}`);
    }
    console.log();
  }

  // Phase transitions
  if (report.phaseTransitions.size > 0) {
    console.log("  Phase Transitions (top 20):");
    const sorted = Array.from(report.phaseTransitions.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20);
    for (const [transition, count] of sorted) {
      console.log(`    ${transition.padEnd(40)} ${count}`);
    }
    console.log();
  }

  // Unvisited phases
  if (report.unvisitedPhases.length > 0) {
    console.log("  Unvisited Phases:");
    for (const phase of report.unvisitedPhases) {
      console.log(`    ${phase}`);
    }
    console.log();
  }

  // Handler coverage
  if (report.handlerCoverage.size > 0) {
    const HANDLER_LABELS: Record<string, string> = {
      onEnter: "enter",
      onAction: "action",
    };
    const HANDLER_ORDER = ["onEnter", "onAction"] as const;
    const phaseNameWidth = Math.max(
      10,
      ...Array.from(report.handlerCoverage.keys()).map((k) => k.length),
    );

    console.log("  Handler Coverage:");
    const headerParts = ["Phase".padEnd(phaseNameWidth)];
    for (const h of HANDLER_ORDER) {
      headerParts.push(HANDLER_LABELS[h].padStart(6));
    }
    console.log(`    ${headerParts.join("  ")}`);
    console.log(`    ${"─".repeat(headerParts.join("  ").length)}`);

    let totalDefined = 0;
    let totalExercised = 0;

    for (const [phase, cov] of report.handlerCoverage) {
      const parts = [phase.padEnd(phaseNameWidth)];
      for (const h of HANDLER_ORDER) {
        const isDefined = cov.defined.includes(h);
        const isExercised = cov.exercised.includes(h);
        if (!isDefined) {
          parts.push("·".padStart(6));
        } else if (isExercised) {
          parts.push("✓".padStart(6));
          totalExercised++;
          totalDefined++;
        } else {
          parts.push("✗".padStart(6));
          totalDefined++;
        }
      }
      console.log(`    ${parts.join("  ")}`);
    }
    const pct = totalDefined > 0 ? Math.round((totalExercised / totalDefined) * 100) : 100;
    console.log();
    console.log(`    ${totalExercised}/${totalDefined} handlers exercised (${pct}%)`);
    console.log();
  }

  // Interaction coverage by phase
  if (report.interactionCoverage.size > 0) {
    console.log("  Interaction Coverage by Phase:");
    for (const [phase, cov] of report.interactionCoverage) {
      const parts: string[] = [];
      if (cov.actions.size > 0) {
        const actionList = Array.from(cov.actions.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name, count]) => `${name}(${count})`)
          .join(", ");
        parts.push(`actions: ${actionList}`);
      }
      if (cov.inputs.size > 0) {
        const inputList = Array.from(cov.inputs.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name, count]) => `${name}(${count})`)
          .join(", ");
        parts.push(`inputs: ${inputList}`);
      }
      console.log(`    ${phase}: ${parts.join(" | ")}`);
    }
    console.log();
  }

  // Dead ends
  if (report.deadEnds.length > 0) {
    console.log("  Dead Ends:");
    for (const { phase, count, turnStats, lastActions } of report.deadEnds) {
      const pct = ((count / simulationCount) * 100).toFixed(1);
      console.log(
        `    ${phase}: ${count} (${pct}%)  turns: min=${turnStats.min} median=${turnStats.median} max=${turnStats.max}`,
      );
      if (lastActions.size > 0) {
        const sorted = Array.from(lastActions.entries()).sort((a, b) => b[1] - a[1]);
        const parts = sorted.map(([name, n]) => `${name}(${n})`).join(", ");
        console.log(`      last action: ${parts}`);
      }
    }
    console.log();
  }

  // Errors
  if (report.errors.length > 0) {
    console.log("  Errors:");
    for (const error of report.errors) {
      console.log(`    [${error.count}x] ${error.message}`);
      console.log(`        Example: turn ${error.exampleTurn}, phase "${error.examplePhase}"`);
    }
    console.log();
  }

  // Stuck
  if (report.stuckCount > 0) {
    console.log(`  Stuck: ${report.stuckCount} simulations`);
    for (const [phase, count] of report.stuckPhases) {
      console.log(`    ${phase}: ${count}`);
    }
    console.log();
  }

  // Game code coverage
  if (report.gameCoverage) {
    printGameCoverage(report.gameCoverage);
  }

  console.log(`${"=".repeat(60)}`);
  console.log();
}

function printGameCoverage(cov: GameCoverage): void {
  console.log("  Game Code Coverage:");

  let totalFns = 0;
  let calledFns = 0;
  let totalBlocks = 0;
  let coveredBlocks = 0;

  const reportFiles = cov.files.filter((f) => !f.path.endsWith("simulation-harness.ts"));

  for (const file of reportFiles) {
    // A function is "signal-partial" if it has uncovered blocks that aren't all noise.
    // Pure-noise uncovered blocks (throw guards, ?? fallbacks) are suppressed from display
    // but still counted in the branch totals so percentages remain honest.
    const uncalledFns = file.functions.filter((f) => f.callCount === 0);
    const signalPartialFns = file.functions.filter((f) => {
      if (f.callCount === 0 || f.uncoveredBlocks === 0) return false;
      return f.uncoveredLocations.some((loc) => !loc.isNoise);
    });
    const noiseOnlyFns = file.functions.filter((f) => {
      if (f.callCount === 0 || f.uncoveredBlocks === 0) return false;
      return f.uncoveredLocations.every((loc) => loc.isNoise);
    });

    totalFns += file.functions.length;
    calledFns += file.functions.length - uncalledFns.length;
    for (const fn of file.functions) {
      totalBlocks += fn.totalBlocks - fn.noiseBlocks;
      coveredBlocks += fn.totalBlocks - fn.uncoveredBlocks;
    }

    const hasProblem = uncalledFns.length > 0 || signalPartialFns.length > 0;
    const flag = hasProblem ? "  [!]" : "";
    console.log(`    ${file.path}${flag}`);

    for (const fn of uncalledFns) {
      console.log(`      ✗ ${fn.name}  (never called)`);
    }
    for (const fn of signalPartialFns) {
      const covered = fn.totalBlocks - fn.uncoveredBlocks;
      console.log(`      ~ ${fn.name}  (${covered}/${fn.totalBlocks} blocks covered)`);
      printUncoveredLocations(fn.uncoveredLocations.filter((loc) => !loc.isNoise));
    }

    // Summarise noise-only functions quietly — they have uncovered branches but all are
    // defensive guards or ?? fallbacks, not real coverage gaps.
    if (noiseOnlyFns.length > 0) {
      const noiseBlockCount = noiseOnlyFns.reduce((sum, fn) => sum + fn.uncoveredBlocks, 0);
      console.log(
        `      (${noiseBlockCount} defensive branch${noiseBlockCount > 1 ? "es" : ""} in ${noiseOnlyFns.length} fn${noiseOnlyFns.length > 1 ? "s" : ""} suppressed as noise)`,
      );
    }
  }

  console.log();

  const fnPct = totalFns > 0 ? Math.round((calledFns / totalFns) * 100) : 100;
  const blockPct = totalBlocks > 0 ? Math.round((coveredBlocks / totalBlocks) * 100) : 100;
  console.log(`    Functions: ${calledFns}/${totalFns} (${fnPct}%)`);
  if (totalBlocks > 0) {
    console.log(`    Branches:  ${coveredBlocks}/${totalBlocks} (${blockPct}%)`);
  }
  console.log();
}

function printUncoveredLocations(locations: import("./coverage").UncoveredBlock[]): void {
  if (locations.length === 0) return;

  // Deduplicate by start line — multiple V8 ranges often map to the same TS line
  const seen = new Set<number>();
  for (const loc of locations) {
    if (seen.has(loc.startLine)) continue;
    seen.add(loc.startLine);
    const lineRef =
      loc.startLine === loc.endLine ? `L${loc.startLine}` : `L${loc.startLine}-${loc.endLine}`;
    const preview = loc.preview.length > 60 ? `${loc.preview.slice(0, 57)}...` : loc.preview;
    console.log(`        ${lineRef}: ${preview}`);
  }
}

function percentile(sorted: number[], p: number): number {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
}
