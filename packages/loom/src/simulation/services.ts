import { createDailyContentFallback } from "../runtime/services/DailyContentFallback";
import type { ContentService } from "../sdk/core/services/ContentService";
import type { DateService } from "../sdk/core/services/DateService";
import type { EmbeddingService, SimilarityResult } from "../sdk/core/services/EmbeddingService";
import type { LLMService } from "../sdk/core/services/LLMService";

/**
 * Content service that reads from the game's daily content fallback files.
 */
export function createContent(gameSlug: string): ContentService {
  const fallback = createDailyContentFallback(gameSlug);
  return {
    async get<T>(contentType: string, key?: string): Promise<T | null> {
      if (!fallback) return null;
      if (key) return fallback.get<T>(contentType, key);
      return fallback.getAll<T>(contentType);
    },
    async require<T>(contentType: string, key?: string): Promise<T> {
      const result = await this.get<T>(contentType, key);
      if (result === null) throw new Error(`Content "${contentType}" not found`);
      return result;
    },
    async set() {},
    async setKeyed() {},
    async list<T>(contentType: string) {
      if (!fallback) return [];
      return fallback.list<T>(contentType);
    },
    async delete() {
      return false;
    },
  };
}

export interface SimulatedDateService extends DateService {
  /** Advance the simulated clock by one tick. Call once per player interaction. */
  tick(): void;
}

/**
 * Date service where now() advances by msPerTick each time tick() is called.
 * now() is idempotent within a tick — multiple calls return the same value.
 * The harness calls tick() once per player interaction.
 */
export function createDate(msPerTick: number): SimulatedDateService {
  const base = Date.now();
  let ticks = 0;

  return {
    async today(): Promise<string> {
      return "2025-01-01";
    },
    async now(): Promise<number> {
      return base + ticks * msPerTick;
    },
    tick() {
      ticks++;
    },
  };
}

/**
 * Handler function for a specific LLM call.
 */
export type LLMHandler<T = unknown> = (context: Record<string, unknown>) => T | Promise<T>;

/**
 * LLM service that dispatches to provided handlers by callId.
 * Throws if an unhandled callId is invoked.
 */
export function createLLM(handlers: Record<string, LLMHandler>): LLMService {
  return {
    async call<T>(callId: string, context: Record<string, unknown>): Promise<T> {
      const handler = handlers[callId];
      if (!handler) throw new Error(`Unexpected LLM call: ${callId}`);
      return handler(context) as T;
    },
  };
}

export interface EmbeddingsConfig {
  /** Probability that similarity() returns a high score (default 0). */
  similarityHitRate?: number;
  /** Score to return when similarity hits (default 0.9). */
  similarityScore?: number;
  /** Probability that mostSimilar() returns a match (default 0). */
  mostSimilarHitRate?: number;
  /** Score to return when mostSimilar hits (default 0.85). */
  mostSimilarScore?: number;
  /** If true, exact string matches (case-insensitive) return score 1.0 (default false). */
  detectExactMatch?: boolean;
  /** Base score for non-matching candidates in rankBySimilarity (default 0). */
  baseScore?: number;
  /** Random jitter to add to baseScore (default 0). */
  scoreJitter?: number;
}

/**
 * Embeddings service with configurable hit rates for testing different code paths.
 * By default returns no matches; configure hit rates to exercise match branches.
 *
 * For games using rankBySimilarity (hot-and-cold style), set:
 * - detectExactMatch: true - so guessing the secret word wins
 * - baseScore: 0.4 - non-matching guesses get reasonable scores
 * - scoreJitter: 0.2 - add variety to scores
 */
export function createEmbeddings(config: EmbeddingsConfig = {}): EmbeddingService {
  const {
    similarityHitRate = 0,
    similarityScore = 0.9,
    mostSimilarHitRate = 0,
    mostSimilarScore = 0.85,
    detectExactMatch = false,
    baseScore = 0,
    scoreJitter = 0,
  } = config;

  const isExactMatch = (a: string, b: string) =>
    detectExactMatch && a.toUpperCase() === b.toUpperCase();

  return {
    async similarity(a: string, b: string): Promise<number> {
      if (isExactMatch(a, b)) return 1.0;
      return Math.random() < similarityHitRate ? similarityScore : 0.3;
    },
    async mostSimilar(query: string, candidates: string[]): Promise<SimilarityResult | null> {
      if (candidates.length === 0) return null;
      const exact = candidates.find((c) => isExactMatch(query, c));
      if (exact) return { text: exact, score: 1.0 };
      if (Math.random() < mostSimilarHitRate) {
        return { text: candidates[0], score: mostSimilarScore };
      }
      return null;
    },
    async rankBySimilarity(query: string, candidates: string[]): Promise<SimilarityResult[]> {
      return candidates
        .map((text) => {
          if (isExactMatch(query, text)) return { text, score: 1.0 };
          const jitter = scoreJitter > 0 ? (Math.random() - 0.5) * scoreJitter : 0;
          return { text, score: Math.max(0, Math.min(1, baseScore + jitter)) };
        })
        .sort((a, b) => b.score - a.score);
    },
  };
}
