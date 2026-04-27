import type { LoomGameContentRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type { ContentItem, ContentService } from "../../sdk/core/services/ContentService";
import type { DailyContentFallback } from "./DailyContentFallback";
import { LoomServiceError } from "./errors";

/**
 * Thrown when required content is not found.
 */
export class ContentNotFoundError extends LoomServiceError {
  readonly errorType = "content_not_found" as const;

  constructor(
    readonly contentType: string,
    readonly key?: string,
  ) {
    const keyInfo = key ? ` for key "${key}"` : "";
    super(`Content "${contentType}"${keyInfo} not found`);
  }

  getDetails(): Record<string, unknown> {
    return {
      contentType: this.contentType,
      key: this.key,
    };
  }
}

/**
 * Options for creating a ContentServiceImpl.
 */
export interface ContentServiceOptions {
  repository: LoomGameContentRepository;
  gameId: number;
  /** Optional fallback for daily seeded games without DB content */
  dailyFallback?: DailyContentFallback;
}

/**
 * Content service implementation that wraps LoomGameContentRepository.
 * Provides game-scoped access to the loom_game_content table.
 *
 * For daily seeded games, falls back to data.json when DB has no content.
 */
export class ContentServiceImpl implements ContentService {
  private repository: LoomGameContentRepository;
  private gameId: number;
  private dailyFallback?: DailyContentFallback;

  constructor(options: ContentServiceOptions) {
    this.repository = options.repository;
    this.gameId = options.gameId;
    this.dailyFallback = options.dailyFallback;
  }

  async get<T = unknown>(contentType: string, key?: string): Promise<T | null> {
    logger.info(`[ContentService] get(${contentType}, ${key ?? "null"}) gameId=${this.gameId}`);
    const row = key
      ? await this.repository.getByKey(this.gameId, contentType, key)
      : await this.repository.get(this.gameId, contentType);

    if (row) {
      logger.info(`[ContentService] ✅ DB hit: id=${row.id}, key=${row.key}`);
      return row.content as T;
    }

    logger.info(`[ContentService] ❌ DB miss, hasFallback=${!!this.dailyFallback}`);

    // Fall back to data.json for seeded games
    if (this.dailyFallback) {
      if (key) {
        const fallbackResult = this.dailyFallback.get<T>(contentType, key);
        logger.info(
          `[ContentService] Fallback get result: ${fallbackResult != null ? "found" : "null"}`,
        );
        return fallbackResult;
      }
      return this.dailyFallback.getAll<T>(contentType);
    }

    return null;
  }

  async require<T = unknown>(contentType: string, key?: string): Promise<T> {
    const result = await this.get<T>(contentType, key);
    if (result === null) {
      throw new ContentNotFoundError(contentType, key);
    }
    return result;
  }

  async set<T>(contentType: string, data: T): Promise<void> {
    await this.repository.upsert({
      gameId: this.gameId,
      contentType,
      key: null,
      content: data,
    });
  }

  async setKeyed<T>(contentType: string, key: string, data: T): Promise<void> {
    await this.repository.upsert({
      gameId: this.gameId,
      contentType,
      key,
      content: data,
    });
  }

  async list<T = unknown>(contentType: string): Promise<ContentItem<T>[]> {
    const rows = await this.repository.listByType(this.gameId, contentType);
    logger.info(
      `[ContentService] list(${contentType}) gameId=${this.gameId} dbRows=${rows.length} keys=[${rows.map((r) => r.key).join(", ")}]`,
    );
    if (rows.length > 0) {
      return rows.map((r) => ({
        key: r.key,
        value: r.content as T,
      }));
    }

    if (this.dailyFallback) {
      const fallbackItems = this.dailyFallback.list<T>(contentType);
      logger.info(`[ContentService] Fallback list: ${fallbackItems.length} items`);
      return fallbackItems;
    }

    return [];
  }

  async delete(contentType: string, key?: string): Promise<boolean> {
    if (key) {
      const row = await this.repository.getByKey(this.gameId, contentType, key);
      if (!row) return false;
      await this.repository.delete(row.id);
      return true;
    }
    const row = await this.repository.get(this.gameId, contentType);
    if (!row) return false;
    await this.repository.delete(row.id);
    return true;
  }
}

/**
 * No-op content service for games that don't use content.
 */
export const noopContent: ContentService = {
  async get<T>(_contentType: string, _key?: string): Promise<T | null> {
    return null;
  },

  async require<T>(contentType: string, key?: string): Promise<T> {
    throw new ContentNotFoundError(contentType, key);
  },

  async set(_contentType: string, _data: unknown): Promise<void> {},

  async setKeyed(_contentType: string, _key: string, _data: unknown): Promise<void> {},

  async list<T>(_contentType: string): Promise<ContentItem<T>[]> {
    return [];
  },

  async delete(_contentType: string, _key?: string): Promise<boolean> {
    return false;
  },
};
