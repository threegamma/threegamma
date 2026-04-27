import type { LoomMessage } from "@fifth-door/db/repositories";

interface TokenUsageChunk {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCachedTokens?: number;
  promptCacheCreationTokens?: number;
  modelKey?: string;
}

export interface SessionTokenSummary {
  totals: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    promptCachedTokens: number;
    promptCacheCreationTokens: number;
  };
  byModel: Record<
    string,
    {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      promptCachedTokens: number;
      promptCacheCreationTokens: number;
    }
  >;
}

export interface SessionImageSummary {
  count: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: number;
}

export interface BuildCycleTiming {
  label: string;
  durationMs: number;
  userMessageId: number;
}

export interface SessionTimingSummary {
  totalMs: number;
  cycles: BuildCycleTiming[];
}

export interface AggregatedSessionUsage {
  tokenSummary: SessionTokenSummary | null;
  imageSummary: SessionImageSummary | null;
  timingSummary: SessionTimingSummary | null;
}

function isTokenUsageChunk(value: unknown): value is TokenUsageChunk {
  if (!value || typeof value !== "object") return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.promptTokens === "number" &&
    typeof o.completionTokens === "number" &&
    typeof o.totalTokens === "number"
  );
}

function addChunk(
  totals: SessionTokenSummary["totals"],
  byModel: SessionTokenSummary["byModel"],
  chunk: TokenUsageChunk,
): void {
  totals.promptTokens += chunk.promptTokens;
  totals.completionTokens += chunk.completionTokens;
  totals.totalTokens += chunk.totalTokens;
  totals.promptCachedTokens += chunk.promptCachedTokens ?? 0;
  totals.promptCacheCreationTokens += chunk.promptCacheCreationTokens ?? 0;

  const key = chunk.modelKey ?? "unknown";
  if (!byModel[key]) {
    byModel[key] = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      promptCachedTokens: 0,
      promptCacheCreationTokens: 0,
    };
  }
  const m = byModel[key];
  m.promptTokens += chunk.promptTokens;
  m.completionTokens += chunk.completionTokens;
  m.totalTokens += chunk.totalTokens;
  m.promptCachedTokens += chunk.promptCachedTokens ?? 0;
  m.promptCacheCreationTokens += chunk.promptCacheCreationTokens ?? 0;
}

/**
 * Compute timing for build cycles (user message → successful markBuilt).
 */
function computeTimingSummary(rows: LoomMessage[]): SessionTimingSummary | null {
  const cycles: BuildCycleTiming[] = [];
  let editCount = 0;

  let lastUserMessage: LoomMessage | null = null;
  let currentBuildIsEdit: boolean | null = null;

  for (const row of rows) {
    if (row.role === "user") {
      lastUserMessage = row;
      currentBuildIsEdit = null;
    }

    if (row.role === "assistant") {
      const meta = row.metadata as Record<string, unknown> | null;
      const buildProgress = meta?.buildProgress as { isEdit?: boolean } | undefined;
      if (buildProgress != null) {
        currentBuildIsEdit = buildProgress.isEdit ?? false;
      }
    }

    if (row.role === "tool" && row.toolName === "markBuilt") {
      const output = row.toolOutput as Record<string, unknown> | null;
      if (output?.success !== true || !lastUserMessage) continue;

      const isEdit = currentBuildIsEdit ?? false;
      const durationMs = row.createdAt.getTime() - lastUserMessage.createdAt.getTime();

      let label: string;
      if (isEdit) {
        editCount++;
        label = `Edit ${editCount}`;
      } else {
        label = "Initial";
      }

      cycles.push({
        label,
        durationMs,
        userMessageId: lastUserMessage.id,
      });

      lastUserMessage = null;
      currentBuildIsEdit = null;
    }
  }

  if (cycles.length === 0) return null;

  const totalMs = cycles.reduce((sum, c) => sum + c.durationMs, 0);
  return { totalMs, cycles };
}

/**
 * Sums usage and imageUsage from every loom message row (unfiltered).
 * Matches client-side useTokenSummary / useImageUsageSummary logic.
 */
export function aggregateLoomSessionUsage(rows: LoomMessage[]): AggregatedSessionUsage {
  const totals: SessionTokenSummary["totals"] = {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    promptCachedTokens: 0,
    promptCacheCreationTokens: 0,
  };
  const byModel: SessionTokenSummary["byModel"] = {};

  const imageTotals: SessionImageSummary = {
    count: 0,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    cost: 0,
  };

  for (const row of rows) {
    const meta = row.metadata;
    if (!meta || typeof meta !== "object" || Array.isArray(meta)) continue;
    const rec = meta as Record<string, unknown>;

    const usage = rec.usage;
    if (isTokenUsageChunk(usage)) {
      addChunk(totals, byModel, usage);
    }

    const toolUsage = rec.toolUsage;
    if (Array.isArray(toolUsage)) {
      for (const item of toolUsage) {
        if (isTokenUsageChunk(item)) {
          addChunk(totals, byModel, item);
        }
      }
    }

    const imageUsage = rec.imageUsage;
    if (imageUsage && typeof imageUsage === "object" && !Array.isArray(imageUsage)) {
      const img = imageUsage as Record<string, unknown>;
      if (typeof img.count === "number") imageTotals.count += img.count;
      if (typeof img.inputTokens === "number") imageTotals.inputTokens += img.inputTokens;
      if (typeof img.outputTokens === "number") imageTotals.outputTokens += img.outputTokens;
      if (typeof img.totalTokens === "number") imageTotals.totalTokens += img.totalTokens;
      if (typeof img.cost === "number") imageTotals.cost += img.cost;
    }
  }

  return {
    tokenSummary: totals.totalTokens > 0 ? { totals, byModel } : null,
    imageSummary: imageTotals.count > 0 ? imageTotals : null,
    timingSummary: computeTimingSummary(rows),
  };
}
