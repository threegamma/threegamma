import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { formatDuration } from "@/components/loom-app/primitives";
import type { BuildCycleTiming } from "@/components/loom-app/studio/types";
import { orpc } from "@/lib/api";

interface TokenUsageSummary {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCachedTokens: number;
  promptCacheCreationTokens: number;
}

interface UsageByModel {
  [modelKey: string]: TokenUsageSummary;
}

export interface MultiModelSummary {
  totals: TokenUsageSummary;
  byModel: UsageByModel;
}

/** Zeroed totals for CostSummaryDisplay when only image costs exist */
export const EMPTY_MULTI_MODEL_TOKEN_SUMMARY: MultiModelSummary = {
  totals: {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    promptCachedTokens: 0,
    promptCacheCreationTokens: 0,
  },
  byModel: {},
};

interface ModelPrice {
  modelKey: string;
  input: string;
  output: string;
  cacheWrites: string;
  cacheReads: string;
}

function formatTokenCount(count: number): string {
  if (count >= 100_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}k`;
  }
  return count.toString();
}

interface TokenStatProps {
  label: string;
  value: number;
  className?: string;
}

function TokenStat({ label, value, className = "text-foreground" }: TokenStatProps) {
  return (
    <span>
      <span className="opacity-60">{label}:</span>{" "}
      <span className={className}>{formatTokenCount(value)}</span>
    </span>
  );
}

function CacheStats({ totals }: { totals: TokenUsageSummary }) {
  const hitRate =
    totals.promptTokens > 0
      ? Math.round((totals.promptCachedTokens / totals.promptTokens) * 100)
      : 0;
  const hasCache = totals.promptCachedTokens > 0 || totals.promptCacheCreationTokens > 0;

  return (
    <>
      <span>
        <span className="opacity-60">Cache Read:</span>{" "}
        <span className={hasCache ? "text-green-400" : "opacity-40"}>
          {formatTokenCount(totals.promptCachedTokens)}
          {hasCache && ` (${hitRate}%)`}
        </span>
      </span>
      {totals.promptCacheCreationTokens > 0 && (
        <TokenStat
          label="Cache Write"
          value={totals.promptCacheCreationTokens}
          className="text-amber-400"
        />
      )}
    </>
  );
}

function calculateCost(summary: TokenUsageSummary, modelPrice: ModelPrice | undefined): number {
  if (!modelPrice) return 0;

  const inputPrice = Number.parseFloat(modelPrice.input);
  const outputPrice = Number.parseFloat(modelPrice.output);
  const cacheWritesPrice = Number.parseFloat(modelPrice.cacheWrites);
  const cacheReadsPrice = Number.parseFloat(modelPrice.cacheReads);

  // promptTokens from the AI SDK includes cached tokens in its total,
  // so subtract them to get the non-cached portion billed at full input price.
  const nonCachedInput = Math.max(
    0,
    summary.promptTokens - summary.promptCachedTokens - summary.promptCacheCreationTokens,
  );
  const inputCost = (nonCachedInput / 1_000_000) * inputPrice;
  const outputCost = (summary.completionTokens / 1_000_000) * outputPrice;
  const cacheWritesCost = (summary.promptCacheCreationTokens / 1_000_000) * cacheWritesPrice;
  const cacheReadsCost = (summary.promptCachedTokens / 1_000_000) * cacheReadsPrice;

  return inputCost + outputCost + cacheWritesCost + cacheReadsCost;
}

function formatCost(cost: number): string {
  return `$${cost.toFixed(2)}`;
}

function useMessageCost(summary: MultiModelSummary, modelKey?: string | null): number | null {
  const { data: modelPrices } = useQuery(orpc.loom.getModelPrices.queryOptions());

  return useMemo(() => {
    if (!modelPrices) return null;

    if (Object.keys(summary.byModel).length > 0) {
      return calculateMultiModelCost(summary.byModel, modelPrices);
    }

    if (modelKey) {
      const modelPrice = modelPrices.find((p) => p.modelKey === modelKey);
      if (modelPrice) {
        return calculateCost(summary.totals, modelPrice);
      }
    }

    return null;
  }, [summary, modelPrices, modelKey]);
}

interface ImageUsageSummary {
  count: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost: number;
}

interface TimingSummary {
  totalMs: number;
  cycles: BuildCycleTiming[];
}

interface CostSummaryDisplayProps {
  tokenSummary: MultiModelSummary;
  imageSummary: ImageUsageSummary | null;
  timingSummary?: TimingSummary | null;
  modelKey?: string | null;
  className?: string;
}

export function CostSummaryDisplay({
  tokenSummary,
  imageSummary,
  timingSummary,
  modelKey,
  className = "",
}: CostSummaryDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const messageCost = useMessageCost(tokenSummary, modelKey);
  const artCost = imageSummary?.cost ?? 0;
  const totalCost = messageCost != null ? messageCost + artCost : null;

  const { totals } = tokenSummary;

  return (
    <div
      className={`px-3 py-2 rounded-lg bg-muted border border-border text-xs text-muted-foreground ${className}`}
    >
      <CollapsedSummary
        totalCost={totalCost}
        initialTimeMs={timingSummary?.cycles[0]?.durationMs ?? null}
        isExpanded={isExpanded}
        onToggle={() => setIsExpanded(!isExpanded)}
      />

      {isExpanded && (
        <ExpandedDetails
          totals={totals}
          messageCost={messageCost}
          imageSummary={imageSummary}
          artCost={artCost}
          timingSummary={timingSummary}
        />
      )}
    </div>
  );
}

interface CollapsedSummaryProps {
  totalCost: number | null;
  initialTimeMs: number | null;
  isExpanded: boolean;
  onToggle: () => void;
}

function CollapsedSummary({
  totalCost,
  initialTimeMs,
  isExpanded,
  onToggle,
}: CollapsedSummaryProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center gap-2 text-left hover:text-foreground transition-colors"
    >
      {isExpanded ? (
        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
      ) : (
        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
      )}
      <span className="opacity-60">Total</span>
      {totalCost !== null && (
        <span className="text-emerald-400 font-medium">{formatCost(totalCost)}</span>
      )}
      {initialTimeMs !== null && (
        <>
          <span className="opacity-40">·</span>
          <span className="opacity-60">Initial</span>
          <span className="text-blue-400">{formatDuration(initialTimeMs)}</span>
        </>
      )}
    </button>
  );
}

interface ExpandedDetailsProps {
  totals: TokenUsageSummary;
  messageCost: number | null;
  imageSummary: ImageUsageSummary | null;
  artCost: number;
  timingSummary?: TimingSummary | null;
}

function ExpandedDetails({
  totals,
  messageCost,
  imageSummary,
  artCost,
  timingSummary,
}: ExpandedDetailsProps) {
  return (
    <div className="mt-2 pt-2 border-t border-border/50 space-y-1">
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <span className="opacity-60">Messages</span>
        <TokenStat label="In" value={totals.promptTokens} />
        <TokenStat label="Out" value={totals.completionTokens} />
        <CacheStats totals={totals} />
        {messageCost !== null && (
          <span className="text-emerald-400">{formatCost(messageCost)}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="opacity-60">Art</span>
        <span className="text-foreground">
          {imageSummary
            ? `${imageSummary.count} image${imageSummary.count !== 1 ? "s" : ""}`
            : "0 images"}
        </span>
        {imageSummary && imageSummary.inputTokens > 0 && (
          <TokenStat label="In" value={imageSummary.inputTokens} />
        )}
        {imageSummary && imageSummary.outputTokens > 0 && (
          <TokenStat label="Out" value={imageSummary.outputTokens} />
        )}
        <span className="text-emerald-400">{formatCost(artCost)}</span>
      </div>
      {timingSummary && timingSummary.cycles.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <span className="opacity-60">Time</span>
          {timingSummary.cycles.map((cycle) => (
            <span key={cycle.userMessageId}>
              <span className="opacity-60">{cycle.label}:</span>{" "}
              <span className="text-blue-400">{formatDuration(cycle.durationMs)}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function calculateMultiModelCost(
  byModel: UsageByModel,
  modelPrices: ModelPrice[] | undefined,
): number {
  if (!modelPrices) return 0;

  let totalCost = 0;
  for (const [modelKey, usage] of Object.entries(byModel)) {
    const price = modelPrices.find((p) => p.modelKey === modelKey);
    if (price) {
      totalCost += calculateCost(usage, price);
    }
  }
  return totalCost;
}
