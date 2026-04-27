/**
 * Image service interface for runtime image fetching.
 *
 * Provides photos from curated stock sources. Use for games that need
 * images at runtime (jigsaw puzzles, picture quizzes, spot-the-difference).
 *
 * For static, pre-generated game art, use manifest.assets.images instead.
 *
 * @example Daily puzzle image
 * ```typescript
 * async onEnter(services, state) {
 *   const today = await services.date.today();
 *   state.imageUrl = await services.images.getPhoto({ seed: today, width: 600, height: 600 });
 *   return { state };
 * }
 * ```
 */

/**
 * Options for photo retrieval.
 */
export interface PhotoOptions {
  /** Deterministic seed — same seed always returns the same image */
  seed?: string;
  /** Desired width in pixels (default: 600) */
  width?: number;
  /** Desired height in pixels (default: 600) */
  height?: number;
  /** Apply grayscale filter */
  grayscale?: boolean;
  /** Apply blur filter (1-10) (default: 0 - no blur) */
  blur?: number;
}

/**
 * Service for runtime image fetching.
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 */
export interface ImageService {
  /**
   * Get a photo URL.
   *
   * Use `seed` for deterministic images — same seed always returns
   * the same photo. Combine with `services.date.today()` for daily images.
   *
   * @returns Image URL string
   */
  getPhoto(options?: PhotoOptions): Promise<string>;
}

/**
 * Extended image service that allows queueing specific seeds.
 * Used for testing scenarios where you need deterministic outcomes.
 *
 * @example Test scenario setup
 * ```typescript
 * const images = createScriptableImageService();
 * images.queueSeed("2025-03-18");
 * // Now when game code calls getPhoto, it uses this seed
 * ```
 */
export interface ScriptableImageService extends ImageService {
  /**
   * Queue a specific seed for the next getPhoto call.
   * The seed overrides any seed in the options passed to getPhoto.
   * Multiple calls queue multiple results (FIFO).
   */
  queueSeed(seed: string): void;

  /**
   * Clear all queued seeds.
   */
  clearQueue(): void;
}
