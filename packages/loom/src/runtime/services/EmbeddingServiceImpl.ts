import { cosineSimilarity, createEmbedding } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type { EmbeddingService, SimilarityResult } from "../../sdk/core/services";

// ============================================================================
// Logging
// ============================================================================

/**
 * Data emitted after each embedding operation for persistence/debugging.
 */
export interface EmbeddingCallLogEntry {
  matchId: number;
  gameId: number;
  operation: "similarity" | "mostSimilar" | "rankBySimilarity";
  query: string;
  candidates: string[];
  result: number | SimilarityResult | SimilarityResult[] | null;
  latencyMs: number;
  success: boolean;
  error: string | null;
}

/**
 * Callback invoked after each embedding operation completes.
 * Implementations typically persist to the loom_embedding_calls table.
 */
export type EmbeddingCallLogger = (entry: EmbeddingCallLogEntry) => void;

export const noopEmbeddingCallLogger: EmbeddingCallLogger = () => {};

// ============================================================================
// Noop implementation
// ============================================================================

export const noopEmbeddings: EmbeddingService = {
  similarity: async (_a, _b) => 0,
  mostSimilar: async (_query, _candidates) => null,
  rankBySimilarity: async (_query, candidates) => candidates.map((text) => ({ text, score: 0 })),
};

// ============================================================================
// Implementation
// ============================================================================

/**
 * Embedding service implementation using the inference package.
 *
 * Embeds texts via OpenRouter and computes cosine similarity.
 * All operations log to the provided callback for debugging.
 */
export class EmbeddingServiceImpl implements EmbeddingService {
  private matchId: number;
  private gameId: number;
  private callLogger: EmbeddingCallLogger;

  constructor(matchId: number, gameId: number, callLogger: EmbeddingCallLogger) {
    this.matchId = matchId;
    this.gameId = gameId;
    this.callLogger = callLogger;
  }

  async similarity(a: string, b: string): Promise<number> {
    const startTime = Date.now();
    try {
      const [embA, embB] = await Promise.all([
        createEmbedding({ input: a }),
        createEmbedding({ input: b }),
      ]);
      const score = cosineSimilarity(embA.data[0].embedding, embB.data[0].embedding);

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "similarity",
        query: a,
        candidates: [b],
        result: score,
        latencyMs: Date.now() - startTime,
        success: true,
        error: null,
      });

      return score;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error("Embedding similarity failed", { error: message });

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "similarity",
        query: a,
        candidates: [b],
        result: null,
        latencyMs: Date.now() - startTime,
        success: false,
        error: message,
      });

      throw error;
    }
  }

  async mostSimilar(query: string, candidates: string[]): Promise<SimilarityResult | null> {
    if (candidates.length === 0) return null;

    const startTime = Date.now();
    try {
      const ranked = await this.rankBySimilarityInternal(query, candidates);
      const best = ranked[0] ?? null;

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "mostSimilar",
        query,
        candidates,
        result: best,
        latencyMs: Date.now() - startTime,
        success: true,
        error: null,
      });

      return best;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error("Embedding mostSimilar failed", { error: message });

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "mostSimilar",
        query,
        candidates,
        result: null,
        latencyMs: Date.now() - startTime,
        success: false,
        error: message,
      });

      throw error;
    }
  }

  async rankBySimilarity(query: string, candidates: string[]): Promise<SimilarityResult[]> {
    if (candidates.length === 0) return [];

    const startTime = Date.now();
    try {
      const ranked = await this.rankBySimilarityInternal(query, candidates);

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "rankBySimilarity",
        query,
        candidates,
        result: ranked,
        latencyMs: Date.now() - startTime,
        success: true,
        error: null,
      });

      return ranked;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error("Embedding rankBySimilarity failed", { error: message });

      this.callLogger({
        matchId: this.matchId,
        gameId: this.gameId,
        operation: "rankBySimilarity",
        query,
        candidates,
        result: null,
        latencyMs: Date.now() - startTime,
        success: false,
        error: message,
      });

      throw error;
    }
  }

  /**
   * Shared implementation: embed query + all candidates in one batch, then rank.
   * Batching all texts minimizes round-trips to the embedding API.
   */
  private async rankBySimilarityInternal(
    query: string,
    candidates: string[],
  ): Promise<SimilarityResult[]> {
    const allTexts = [query, ...candidates];
    const response = await createEmbedding({ input: allTexts });

    const queryEmbedding = response.data[0].embedding;
    const results: SimilarityResult[] = candidates.map((text, i) => ({
      text,
      score: cosineSimilarity(queryEmbedding, response.data[i + 1].embedding),
    }));

    results.sort((a, b) => b.score - a.score);
    return results;
  }
}
