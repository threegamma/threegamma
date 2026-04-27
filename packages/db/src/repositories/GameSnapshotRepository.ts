import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface SnapshotData {
  trigger: "game_started" | "player_action" | "manual_update" | "revert";
  actionName?: string;
  params?: Record<string, unknown>; // Table-based parameters
  success?: boolean;
  message?: string;
  revertedToSnapshotId?: number;
  gameState: Record<string, unknown>;
}

export class GameSnapshotRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(
    matchId: number,
    playerId: number | null,
    trigger: string,
    snapshotData: SnapshotData,
    metadata?: Record<string, unknown>,
  ) {
    return await this.database
      .insertInto("gameSnapshots")
      .values({
        matchId,
        playerId,
        trigger,
        snapshotData: JSON.stringify(snapshotData),
        metadata: JSON.stringify(metadata || {}),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findByMatchId(matchId: number) {
    return await this.database
      .selectFrom("gameSnapshots")
      .selectAll()
      .where("matchId", "=", matchId)
      .orderBy("createdAt", "asc")
      .execute();
  }

  async findLatestByMatchId(matchId: number) {
    return await this.database
      .selectFrom("gameSnapshots")
      .selectAll()
      .where("matchId", "=", matchId)
      .orderBy("createdAt", "desc")
      .limit(1)
      .executeTakeFirst();
  }

  async findByMatchIdAndTrigger(matchId: number, trigger: string) {
    return await this.database
      .selectFrom("gameSnapshots")
      .selectAll()
      .where("matchId", "=", matchId)
      .where("trigger", "=", trigger)
      .orderBy("createdAt", "asc")
      .execute();
  }

  async findById(snapshotId: number) {
    return await this.database
      .selectFrom("gameSnapshots")
      .selectAll()
      .where("id", "=", snapshotId)
      .executeTakeFirst();
  }

  /**
   * Get recent player action snapshots for a match.
   * Used to build decision history for bots in memory-based games.
   * Returns snapshots in reverse chronological order (most recent first).
   * Note: Each action creates 2 snapshots (pre/post), so we fetch extra and dedupe.
   * We keep the POST-action snapshot because it contains world.objects populated
   * by regenerateCanvasObjectsForLookup() with _forgeAction metadata.
   */
  async findRecentPlayerActions(matchId: number, limit: number = 20) {
    // Fetch extra since each action creates 2 snapshots
    const snapshots = await this.database
      .selectFrom("gameSnapshots")
      .selectAll()
      .where("matchId", "=", matchId)
      .where("trigger", "=", "player_action")
      .orderBy("createdAt", "desc")
      .limit(limit * 2)
      .execute();

    // Deduplicate by keeping the NEWER (post-action) snapshot
    // because it contains world.objects with _forgeAction metadata
    const seen = new Set<string>();
    const dedupedSnapshots = [];

    for (const snapshot of snapshots) {
      const data =
        typeof snapshot.snapshotData === "string"
          ? JSON.parse(snapshot.snapshotData)
          : snapshot.snapshotData;

      const key = `${snapshot.playerId}-${data?.actionName}-${JSON.stringify(data?.params || {})}`;

      if (!seen.has(key)) {
        seen.add(key);
        dedupedSnapshots.push(snapshot);
        if (dedupedSnapshots.length >= limit) break;
      }
    }

    return dedupedSnapshots;
  }
}
