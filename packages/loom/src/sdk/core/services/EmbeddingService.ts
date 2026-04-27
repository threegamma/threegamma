/**
 * Result of a similarity-ranked lookup.
 */
export interface SimilarityResult {
  /** The candidate text */
  text: string;
  /** Cosine similarity score, 0–1 (1 = identical meaning) */
  score: number;
}

/**
 * Embedding service for semantic similarity mechanics.
 *
 * Uses vector embeddings to measure how close two pieces of text are in
 * meaning — enabling mechanics that plain string comparison cannot support.
 *
 * **When to use embeddings:**
 * - Accepting near-synonyms as correct answers (Family Feud, trivia)
 * - Rejecting answers that are too similar to forbidden ones (Taboo-style)
 * - "Getting warmer" feedback as a player iterates toward a target word (hot and cold)
 * - Scoring creative answers by how close they are to an ideal
 * - Deduplicating player submissions that mean the same thing
 *
 * **When NOT to use embeddings:**
 * - Exact string matching (use `===`)
 * - Deterministic word validation (use `words.isValidWord`)
 * - Complex subjective judgment with reasoning (use `llm.call`)
 *
 * **Similarity scores:**
 * - `0.9+` — near-identical meaning (synonyms, inflections)
 * - `0.7–0.9` — strongly related concepts
 * - `0.5–0.7` — loosely related
 * - `< 0.5` — unrelated
 *
 * Typical thresholds: `0.75` for "close enough" matching, `0.85` for tight matching.
 *
 * ```typescript
 * // Family Feud: accept synonyms as correct
 * const match = await services.embeddings.mostSimilar(guess, answers);
 * if (match && match.score >= 0.75) {
 *   // Player's answer matches this survey answer
 * }
 *
 * // Hot-and-cold: rank all guesses by closeness to the secret word
 * const ranked = await services.embeddings.rankBySimilarity(
 *   state.secretWord,
 *   state.guesses.map((g) => g.word),
 * );
 * // ranked[0] is the closest guess so far
 *
 * // Avoid-the-obvious: reject answers too similar to already-used ones
 * const closest = await services.embeddings.mostSimilar(answer, usedAnswers);
 * if (closest && closest.score >= BLOCK_THRESHOLD) {
 *   // Answer is too predictable — reject it
 * }
 * ```
 */
export interface EmbeddingService {
  /**
   * Semantic similarity between two strings.
   *
   * Returns a score from 0 (unrelated) to 1 (identical meaning).
   * Useful for pairwise checks: is this clue too close to the secret word?
   *
   * @param a - First text
   * @param b - Second text
   * @returns Similarity score 0–1
   *
   * @example
   * ```typescript
   * const score = await services.embeddings.similarity("car", "automobile");
   * // score ≈ 0.95 (near-synonyms)
   *
   * const score2 = await services.embeddings.similarity("car", "banana");
   * // score2 ≈ 0.15 (unrelated)
   * ```
   */
  similarity(a: string, b: string): Promise<number>;

  /**
   * Find the most semantically similar candidate from a list.
   *
   * Returns the best match and its score, or `null` if candidates is empty.
   * The primary operation for "does this answer match any of these?" mechanics.
   *
   * @param query - The input text to compare against
   * @param candidates - List of texts to search
   * @returns The closest candidate with score, or null if list is empty
   *
   * @example
   * ```typescript
   * const match = await services.embeddings.mostSimilar("automobile", [
   *   "BICYCLE", "CAR", "TRAIN",
   * ]);
   * // match = { text: "CAR", score: 0.95 }
   * ```
   */
  mostSimilar(query: string, candidates: string[]): Promise<SimilarityResult | null>;

  /**
   * Rank all candidates by semantic similarity to a query, highest first.
   *
   * Returns the full sorted list — every candidate with its score.
   * Use when the distance itself is game content (getting warmer, leaderboards).
   *
   * @param query - The reference text to rank against
   * @param candidates - List of texts to rank
   * @returns All candidates sorted by score descending
   *
   * @example
   * ```typescript
   * // Hot-and-cold: show how close each past guess was to the target
   * const ranked = await services.embeddings.rankBySimilarity(
   *   state.secretWord,
   *   state.guesses.map((g) => g.word),
   * );
   * // ranked[0] = closest guess, ranked[last] = furthest
   * ```
   */
  rankBySimilarity(query: string, candidates: string[]): Promise<SimilarityResult[]>;
}
