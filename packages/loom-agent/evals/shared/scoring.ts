export interface TurnSummary {
  turn: number;
  finishReason: string;
  toolCalls: number;
  toolNames?: string[];
}

/**
 * Count lines of code, optionally skipping path prefixes.
 */
export function countLinesOfCode(
  files: Record<string, string>,
  skipPrefixes: string[] = ["scripts/"],
): number {
  let total = 0;
  for (const [path, content] of Object.entries(files)) {
    if (skipPrefixes.some((p) => path.startsWith(p))) continue;
    total += content.split("\n").length;
  }
  return total;
}

export function aggregateToolCalls(turns: TurnSummary[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const turn of turns) {
    for (const name of turn.toolNames ?? []) {
      counts[name] = (counts[name] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Build per-tool metrics keyed as `tool_calls/{name}` and `tool_failures/{name}`.
 */
export function buildToolMetrics(
  toolCallCounts: Record<string, number>,
  toolFailures: Record<string, number>,
): Record<string, number> {
  const metrics: Record<string, number> = {};
  for (const [name, count] of Object.entries(toolCallCounts)) {
    metrics[`tool_calls/${name}`] = count;
  }
  for (const [name, count] of Object.entries(toolFailures)) {
    metrics[`tool_failures/${name}`] = count;
  }
  return metrics;
}
