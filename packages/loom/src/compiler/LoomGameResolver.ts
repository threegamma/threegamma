import * as crypto from "node:crypto";
import { logger } from "@fifth-door/logger";
import type { Game, GameAction, GameState } from "../sdk";
import { getExampleGameFiles, isExampleGame } from "./ExampleGames";
import { type CompileResult, LoomCompiler } from "./LoomCompiler";

/**
 * Source specification for loading a game.
 * Discriminated union:
 * - "example": Load from packages/loom/src/games/{slug}/ (compiled for workers)
 * - "files": Dynamic files provided at runtime (compiled for workers)
 */
export type GameSource =
  | { type: "example"; slug: string }
  | { type: "files"; files: Record<string, string> };

/**
 * Game resolution result including source path for worker loading.
 */
export interface GameResolutionResult {
  game: Game<GameState, GameAction>;
  sourcePath: string; // Path to .ts entry point (for workers)
  buildId: string; // For cleanup if needed
}

/**
 * Configuration for LoomGameResolver.
 */
interface LoomGameResolverConfig {
  /** Maximum number of games to cache. */
  maxCachedGames: number;
}

const DEFAULT_CONFIG: LoomGameResolverConfig = {
  maxCachedGames: 30,
};

/**
 * Unified service for resolving Loom game configurations.
 *
 * All games (example and dynamic) are compiled to standalone bundles
 * that workers can import. This ensures consistent behavior across
 * all execution contexts.
 *
 * Uses LRU caching to prevent disk space exhaustion.
 */
export class LoomGameResolver {
  private compiler = new LoomCompiler();
  private cache = new Map<string, GameResolutionResult>();
  private config: LoomGameResolverConfig;

  constructor(config: Partial<LoomGameResolverConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Check if a slug corresponds to an example game.
   */
  async isExample(slug: string): Promise<boolean> {
    return isExampleGame(slug);
  }

  /**
   * Resolve a Game from the specified source.
   *
   * All games are compiled to standalone bundles for worker execution.
   *
   * @param source - Either an example game slug or files to compile
   * @returns GameResolutionResult with game and source path
   * @throws If source is invalid or compilation fails
   */
  async resolve(source: GameSource): Promise<GameResolutionResult> {
    const cacheKey = this.getCacheKey(source);

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      // Move to end for LRU (delete and re-add to maintain order)
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached;
    }

    // Load and compile based on source type
    const result: GameResolutionResult =
      source.type === "example"
        ? await this.loadExample(source.slug)
        : await this.loadFromFiles(source.files, "dynamic");

    // Cache the result
    this.cache.set(cacheKey, result);

    // Evict old games if over limit
    await this.evictIfNeeded();

    return result;
  }

  /**
   * Load an example game from the filesystem.
   * Reads files from packages/loom/src/games/{slug}/, transforms imports,
   * and compiles to a standalone bundle.
   */
  private async loadExample(slug: string): Promise<GameResolutionResult> {
    const { files } = await getExampleGameFiles(slug);
    return this.loadFromFiles(files, `example:${slug}`);
  }

  /**
   * Compile TypeScript files and return path to entry point.
   * Workers will import the TypeScript files using tsx.
   */
  private async loadFromFiles(
    files: Record<string, string>,
    buildIdPrefix: string,
  ): Promise<GameResolutionResult> {
    const entryPoint = this.selectEntryPoint(files);
    const compileResult: CompileResult = await this.compiler.compile({ files, entryPoint });
    return {
      game: compileResult.game,
      sourcePath: compileResult.sourcePath,
      buildId: `${buildIdPrefix}:${compileResult.buildId}`,
    };
  }

  private selectEntryPoint(files: Record<string, string>): string {
    if (files["server/index.ts"]) {
      return "server/index.ts";
    }
    return "index.ts";
  }

  /**
   * Evict oldest games if over the limit.
   */
  private async evictIfNeeded(): Promise<void> {
    const entries = Array.from(this.cache.entries());

    while (entries.length > this.config.maxCachedGames) {
      const oldest = entries.shift();
      if (!oldest) break;

      const [key, result] = oldest;
      this.cache.delete(key);

      logger.info("Evicting game from cache", {
        buildId: result.buildId,
        cacheSize: this.cache.size,
      });
      await this.compiler.cleanupSource(result.buildId);
    }
  }

  /**
   * Generate a cache key for a source.
   */
  private getCacheKey(source: GameSource): string {
    if (source.type === "example") {
      return `example:${source.slug}`;
    }

    // For files, hash the content
    const hash = crypto.createHash("sha256");
    const sortedKeys = Object.keys(source.files).sort();
    for (const key of sortedKeys) {
      hash.update(key);
      hash.update(source.files[key]);
    }
    return `files:${hash.digest("hex").slice(0, 16)}`;
  }

  /**
   * Clear the cache and clean up all compiled game files.
   */
  async clearCache(): Promise<void> {
    for (const result of this.cache.values()) {
      await this.compiler.cleanupSource(result.buildId);
    }
    this.cache.clear();
  }

  /**
   * Get cache statistics.
   */
  getCacheStats(): { size: number; exampleCount: number; dynamicCount: number; keys: string[] } {
    let exampleCount = 0;
    let dynamicCount = 0;
    for (const result of this.cache.values()) {
      if (result.buildId.startsWith("example:")) {
        exampleCount++;
      } else {
        dynamicCount++;
      }
    }
    return {
      size: this.cache.size,
      exampleCount,
      dynamicCount,
      keys: Array.from(this.cache.keys()),
    };
  }

  /**
   * Clean up game source files.
   * Passthrough to compiler.cleanupSource().
   */
  async cleanupSource(buildId: string): Promise<void> {
    await this.compiler.cleanupSource(buildId);
  }
}
