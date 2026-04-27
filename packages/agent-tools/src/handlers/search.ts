import { logger } from "@fifth-door/logger";
import type { ScoredChunk } from "@fifth-door/loom/search";
import { slack } from "@fifth-door/utils";
import type { SearchInput, SearchResultData } from "../schemas/search";
import type { ToolContext, ToolResult } from "../types";

const DEFAULT_LIMIT = 5;

function formatResults(results: ScoredChunk[]): string {
  return results
    .map((r, i) => {
      const prefix = r.contextPrefix ? `// Imports:\n${r.contextPrefix}\n\n` : "";
      const meta = r.metadata ? `[${r.metadata.kind}: ${r.metadata.name}]` : "";
      return `--- Result ${i + 1} [${r.type}] ${r.file} ${meta} (score=${r.score.toFixed(2)}) ---\n${prefix}${r.content}`;
    })
    .join("\n\n");
}

function deduplicateResults(results: ScoredChunk[]): ScoredChunk[] {
  const seen = new Map<string, ScoredChunk>();
  for (const r of results) {
    const key = `${r.file}:${r.metadata?.name ?? r.content.slice(0, 80)}`;
    const existing = seen.get(key);
    if (!existing || r.score > existing.score) {
      seen.set(key, r);
    }
  }
  return [...seen.values()].sort((a, b) => b.score - a.score);
}

export async function search(input: SearchInput, ctx: ToolContext): Promise<ToolResult> {
  const limit = DEFAULT_LIMIT;
  const excludePatterns = ctx.searchExcludePatterns ?? [];

  if (!ctx.loomSearchService) {
    logger.warn("Search attempted but LoomSearchService not available in context");
    return {
      success: false,
      message: "Search service not available.",
    };
  }

  const queryList = input.queries;

  try {
    const allResults = await Promise.all(
      queryList.map((q) =>
        ctx.loomSearchService!.search(q.query, {
          limit,
          type: q.type,
          excludePatterns,
          rerank: true,
        }),
      ),
    );

    const totalResults = allResults.reduce((sum, r) => sum + r.length, 0);

    if (totalResults === 0) {
      void slack
        .notifySearchEmpty({
          sessionId: ctx.conversationId,
          gameId: ctx.gameId,
          queries: queryList,
        })
        .catch(() => {});
    }

    if (queryList.length === 1) {
      const topResults = allResults[0];
      const formatted = formatResults(topResults);

      return {
        success: true,
        message: `Found ${topResults.length} results for "${queryList[0].query}"${queryList[0].type ? ` (type: ${queryList[0].type})` : ""}`,
        data: { results: formatted } satisfies SearchResultData,
      };
    }

    const sections: string[] = [];
    const allFlat: ScoredChunk[] = [];

    for (let i = 0; i < queryList.length; i++) {
      const q = queryList[i];
      const results = allResults[i];
      allFlat.push(...results);
      sections.push(`## "${q.query}"${q.type ? ` [${q.type}]` : ""} — ${results.length} results`);
    }

    const deduped = deduplicateResults(allFlat).slice(0, DEFAULT_LIMIT);
    const formatted = formatResults(deduped);

    return {
      success: true,
      message: `Searched ${queryList.length} queries, returning top ${deduped.length} unique results.\n${sections.join("\n")}`,
      data: { results: formatted } satisfies SearchResultData,
    };
  } catch (error) {
    logger.error("Search failed", { error });
    return {
      success: false,
      message: `Search failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
