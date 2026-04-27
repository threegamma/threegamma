import { createCompletion, MODELS } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { ScoredChunk } from "./chunk";

export const RERANK_POOL_SIZE = 15;
export const RERANK_MODEL = MODELS.CLAUDE_4_5_HAIKU;
const RERANK_TIMEOUT_MS = 15_000;

interface RerankScore {
  index: number;
  score: number;
}

/** Re-rank candidates using LLM to score relevance */
export async function rerankResults(
  query: string,
  candidates: ScoredChunk[],
): Promise<ScoredChunk[]> {
  if (candidates.length === 0) return candidates;

  const summaries = candidates.map((c, i) => {
    const meta = c.metadata ? `[${c.metadata.kind}: ${c.metadata.name}]` : "";
    const preview = c.content.slice(0, 300).replace(/\n/g, " ");
    return `[${i}] ${c.file} ${meta}\n${preview}`;
  });

  const prompt = `You are a search relevance scorer for a game development framework.

Query: "${query}"

Score each result's relevance from 0-10:
- 10: Exact match (defines/implements what the query asks for)
- 7-9: Highly relevant (directly answers the query)
- 4-6: Somewhat relevant (related but not direct)
- 1-3: Tangentially related
- 0: Not relevant

Results:
${summaries.join("\n\n")}

Respond with ONLY a JSON array of objects with "index" and "score" fields, ordered by score descending.
Example: [{"index": 2, "score": 9}, {"index": 0, "score": 7}, ...]`;

  try {
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Rerank timed out")), RERANK_TIMEOUT_MS),
    );
    const response = await Promise.race([
      createCompletion({
        model: RERANK_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        maxTokens: 500,
        retry: { maxRetries: 0, enableProviderFailover: false },
      }),
      timeout,
    ]);

    const content = response.message.content.trim();

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      logger.warn("Rerank failed to parse JSON, using original order", { content });
      return candidates;
    }

    const scores = JSON.parse(jsonMatch[0]) as RerankScore[];

    const reranked: ScoredChunk[] = [];
    const seen = new Set<number>();

    for (const { index, score } of scores) {
      if (index >= 0 && index < candidates.length && !seen.has(index)) {
        seen.add(index);
        reranked.push({
          ...candidates[index],
          score: score / 10,
        });
      }
    }

    for (let i = 0; i < candidates.length; i++) {
      if (!seen.has(i)) {
        reranked.push(candidates[i]);
      }
    }

    logger.info("Rerank completed", {
      query,
      topReranked: reranked.slice(0, 5).map((r) => `${r.file} (${r.score.toFixed(2)})`),
    });

    return reranked;
  } catch (error) {
    logger.warn("Rerank failed, using original order", {
      error: error instanceof Error ? error.message : String(error),
      model: RERANK_MODEL,
      candidateCount: candidates.length,
    });
    return candidates;
  }
}
