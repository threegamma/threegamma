import type { LoomGameContentRepository } from "@fifth-door/db/repositories";
import type { ContentItem, PlayerContentService } from "../../sdk/core/services/ContentService";

/**
 * Player content service implementation that wraps LoomGameContentRepository.
 * Provides player-scoped access to the loom_game_content table.
 */
export function createPlayerContentService(
  repository: LoomGameContentRepository,
  gameId: number,
  playerId: string,
): PlayerContentService {
  return {
    async get<T = unknown>(contentType: string, key?: string): Promise<T | null> {
      const row = await repository.getPlayerContent(gameId, playerId, contentType, key);
      if (!row) return null;
      return row.content as T;
    },

    async set<T>(contentType: string, data: T): Promise<void> {
      await repository.upsertPlayerContent({
        gameId,
        playerId,
        contentType,
        key: undefined,
        content: data,
      });
    },

    async setKeyed<T>(contentType: string, key: string, data: T): Promise<void> {
      await repository.upsertPlayerContent({
        gameId,
        playerId,
        contentType,
        key,
        content: data,
      });
    },

    async list<T = unknown>(contentType: string): Promise<ContentItem<T>[]> {
      const rows = await repository.listPlayerContent(gameId, playerId, contentType);
      return rows.map((r) => ({
        key: r.key,
        value: r.content as T,
      }));
    },

    async delete(contentType: string, key?: string): Promise<boolean> {
      return repository.deletePlayerContent(gameId, playerId, contentType, key);
    },
  };
}

/**
 * No-op player content service for games that don't use player content.
 */
export const noopPlayerContent: PlayerContentService = {
  async get<T>(_contentType: string, _key?: string): Promise<T | null> {
    return null;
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
