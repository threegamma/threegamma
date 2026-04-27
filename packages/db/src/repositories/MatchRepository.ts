import {
  MATCH_SCHEMA,
  MATCH_WITH_GAME_CODE_SCHEMA,
  MATCH_WITH_LOBBY_SCHEMA,
  type Match,
  type MatchWithGameCode,
  type MatchWithLobby,
} from "@fifth-door/schemas";
import { type Kysely, sql } from "kysely";
import type { Database } from "../database";

export class MatchRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async countActiveMatches(): Promise<{ activeCount: number }> {
    const result = await this.database
      .selectFrom("matches")
      .innerJoin("lobbies", "lobbies.matchId", "matches.id")
      .innerJoin("games", "lobbies.gameId", "games.id")
      .select(({ fn }) => [fn.count<number>("matches.id").as("count")])
      .where("games.evaluation", "=", false)
      .where("matches.status", "in", ["active", "waiting"])
      .executeTakeFirstOrThrow();

    return { activeCount: Number(result.count) };
  }

  async findAllWithLobby() {
    const matches = await this.database
      .selectFrom("matches")
      .innerJoin("lobbies", "lobbies.matchId", "matches.id")
      .innerJoin("games", "lobbies.gameId", "games.id")
      .select([
        "matches.id",
        "matches.status",
        "matches.playerCount",
        "matches.createdAt",
        "matches.updatedAt",
        "matches.completedAt",
        "games.title as game.title",
        "games.slug as game.slug",
        "lobbies.name as lobby.name",
      ])
      .where("games.evaluation", "=", false)
      .orderBy(
        sql`
          CASE 
            WHEN matches.status = 'active' THEN 0
            WHEN matches.status = 'waiting' THEN 1
            WHEN matches.status = 'completed' THEN 2
            ELSE 3
          END
        `,
      )
      .orderBy("matches.updatedAt", "desc")
      .execute();

    // Transform flat result to nested structure
    return matches.map((match) => {
      const result = match as typeof match & {
        "game.title": string;
        "game.slug": string;
        "lobby.name": string | null;
      };

      return {
        id: result.id,
        status: result.status,
        playerCount: result.playerCount,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt,
        completedAt: result.completedAt,
        game: {
          title: result["game.title"],
          slug: result["game.slug"],
        },
        lobbyName: result["lobby.name"],
      };
    });
  }

  async findById(id: number): Promise<Match | null> {
    const match = await this.database
      .selectFrom("matches")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    if (!match) return null;
    return MATCH_SCHEMA.parse(match);
  }

  async findByIdWithLobby(id: number): Promise<MatchWithLobby | null> {
    const match = await this.database
      .selectFrom("matches")
      .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
      .innerJoin("games", "gameVersions.gameId", "games.id")
      .select([
        "matches.id",
        "matches.gameVersionId",
        "matches.status",
        "matches.playerCount",
        "matches.gameState",
        "matches.isStudio",
        "matches.createdAt",
        "matches.updatedAt",
        "matches.completedAt",
        "gameVersions.engine as gameEngine",
        "games.id as gameId",
        "games.title as gameTitle",
        "games.slug as gameSlug",
        "games.manifest as gameManifest",
        "games.rulebook as gameRulebook",
      ])
      .where("matches.id", "=", id)
      .executeTakeFirst();

    if (!match) return null;

    // Find the lobby that created this match with full data
    const lobby = await this.database
      .selectFrom("lobbies")
      .innerJoin("games", "lobbies.gameId", "games.id")
      .select(["lobbies.id", "lobbies.name", "lobbies.creatorUserId", "lobbies.password"])
      .where("lobbies.matchId", "=", match.id)
      .executeTakeFirst();

    if (!lobby) return null;

    // Get full players data from lobby (only active players)
    const players = await this.database
      .selectFrom("lobbyPlayers")
      .leftJoin("user", "lobbyPlayers.userId", "user.id")
      .select([
        "lobbyPlayers.id",
        "lobbyPlayers.lobbyId",
        "lobbyPlayers.userId",
        "lobbyPlayers.playerSlot",
        "lobbyPlayers.playerType",
        "lobbyPlayers.isReady",
        "lobbyPlayers.joinedAt",
        "lobbyPlayers.botUsername",
        "user.email as userEmail",
        "user.username as username",
      ])
      .where("lobbyPlayers.lobbyId", "=", lobby.id)
      .where("lobbyPlayers.leftAt", "is", null)
      .orderBy("lobbyPlayers.playerSlot", "asc")
      .execute();

    return MATCH_WITH_LOBBY_SCHEMA.parse({
      ...match,
      lobby: {
        id: lobby.id,
        name: lobby.name,
        creatorUserId: lobby.creatorUserId,
        password: lobby.password,
        players,
        game: {
          gameId: match.gameId,
          title: match.gameTitle,
          slug: match.gameSlug,
          minPlayers: match.gameManifest?.minPlayers ?? 2,
          maxPlayers: match.gameManifest?.maxPlayers ?? 8,
          rulebook: match.gameRulebook,
          engine: match.gameEngine,
          leaderboardMode: match.gameManifest?.leaderboardMode ?? "none",
        },
      },
    });
  }

  async findByIdWithGameCode(id: number): Promise<MatchWithGameCode | null> {
    const match = await this.database
      .selectFrom("matches")
      .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
      .select([
        "matches.id",
        "matches.gameVersionId",
        "matches.status",
        "matches.playerCount",
        "matches.gameState",
        "matches.gameParameters",
        "matches.isStudio",
        "matches.createdAt",
        "matches.updatedAt",
        "matches.completedAt",
        "gameVersions.engine",
      ])
      .where("matches.id", "=", id)
      .executeTakeFirst();

    if (!match) return null;
    return MATCH_WITH_GAME_CODE_SCHEMA.parse(match);
  }

  // Raw match data without validation - for game initialization
  async findByIdRaw(id: number) {
    return await this.database
      .selectFrom("matches")
      .select([
        "matches.id",
        "matches.gameVersionId",
        "matches.status",
        "matches.gameState",
        "matches.gameParameters",
      ])
      .where("matches.id", "=", id)
      .executeTakeFirst();
  }

  async create(params: {
    gameVersionId: number;
    playerCount: number;
    isStudio?: boolean;
  }): Promise<Match> {
    const match = await this.database
      .insertInto("matches")
      .values({
        gameVersionId: params.gameVersionId,
        status: "waiting",
        playerCount: params.playerCount,
        ...(params.isStudio && { isStudio: true }),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return MATCH_SCHEMA.parse(match);
  }

  async updateStatus(id: number, status: string, gameState?: unknown) {
    let query = this.database
      .updateTable("matches")
      .set({
        status,
        updatedAt: new Date(),
        ...(status === "completed" && { completedAt: new Date() }),
      })
      .where("id", "=", id);

    if (gameState !== undefined) {
      query = query.set({ gameState: JSON.stringify(gameState) });
    }

    return await query.returningAll().executeTakeFirstOrThrow();
  }

  async updateGameState(id: number, gameState: unknown) {
    // Clean null values from arrays to prevent UI crashes
    const cleanedGameState = this.cleanNullsFromGameState(gameState);

    return await this.database
      .updateTable("matches")
      .set({
        gameState: JSON.stringify(cleanedGameState),
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .execute();
  }

  async updateGameParameters(id: number, gameParameters: Record<string, unknown>) {
    return await this.database
      .updateTable("matches")
      .set({
        gameParameters: JSON.stringify(gameParameters),
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .execute();
  }

  async updateGameVersion(id: number, gameVersionId: number) {
    return await this.database
      .updateTable("matches")
      .set({
        gameVersionId,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .execute();
  }

  async updateGameVersionByGameId(gameId: number, gameVersionId: number) {
    // Update all active matches for this game to use the new version
    return await this.database
      .updateTable("matches")
      .set({
        gameVersionId,
        updatedAt: new Date(),
      })
      .where(
        "gameVersionId",
        "in",
        this.database
          .selectFrom("gameVersions")
          .select("id")
          .where("gameVersions.gameId", "=", gameId),
      )
      .where("status", "in", ["waiting", "active"])
      .execute();
  }

  private cleanNullsFromGameState(obj: unknown): unknown {
    if (obj === null || obj === undefined) {
      return obj;
    }

    if (Array.isArray(obj)) {
      // Preserve array shape (including null placeholders), recurse per item.
      return obj.map((item) => this.cleanNullsFromGameState(item));
    }

    if (typeof obj === "object") {
      const cleaned: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        cleaned[key] = this.cleanNullsFromGameState(value);
      }
      return cleaned;
    }

    return obj;
  }

  async markCompleted(id: number) {
    const result = await this.database
      .updateTable("matches")
      .set({
        status: "completed",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .executeTakeFirst();

    return result.numUpdatedRows > 0n;
  }

  async getGameState(id: number): Promise<{
    gameState: unknown;
  } | null> {
    const match = await this.database
      .selectFrom("matches")
      .select(["gameState"])
      .where("id", "=", id)
      .executeTakeFirst();

    if (!match) return null;

    return {
      gameState: match.gameState || {},
    };
  }

  async getLobbyId(matchId: number): Promise<number | null> {
    const lobby = await this.database
      .selectFrom("lobbies")
      .select("id")
      .where("matchId", "=", matchId)
      .executeTakeFirst();

    return lobby?.id ?? null;
  }

  async getMatchPlayer(
    matchId: number,
    playerId: number,
  ): Promise<{ lobbyId: number; playerSlot: number } | null> {
    // Get the lobby for this match
    const lobby = await this.database
      .selectFrom("lobbies")
      .select("id")
      .where("matchId", "=", matchId)
      .executeTakeFirst();

    if (!lobby) return null;

    // For now, assume playerId (1-4) directly maps to playerSlot (1-4)
    // This is a simplification until we have proper match-player mapping
    return {
      lobbyId: lobby.id,
      playerSlot: playerId,
    };
  }

  /**
   * Returns the set of targetDate values for which the user has a match
   * (waiting, active, or completed) for the given game.
   */
  async getPlayedDatesForUser(
    userId: string,
    gameId: number,
  ): Promise<Map<string, "active" | "completed">> {
    const rows = await this.database
      .selectFrom("matches as m")
      .innerJoin("lobbies as l", "l.matchId", "m.id")
      .innerJoin("gameVersions as gv", "m.gameVersionId", "gv.id")
      .select([sql<string>`m.game_parameters->>'targetDate'`.as("targetDate"), "m.status"])
      .where("l.creatorUserId", "=", userId)
      .where("gv.gameId", "=", gameId)
      .where("m.status", "in", ["waiting", "active", "completed"])
      .where("m.isStudio", "=", false)
      .where(sql<boolean>`m.game_parameters->>'targetDate' IS NOT NULL`)
      .execute();

    const result = new Map<string, "active" | "completed">();
    for (const row of rows) {
      if (!row.targetDate) continue;
      const existing = result.get(row.targetDate);
      if (row.status === "completed" || existing !== "completed") {
        result.set(row.targetDate, row.status === "completed" ? "completed" : "active");
      }
    }
    return result;
  }

  async hasMatchForUserWithParameters(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<boolean> {
    const result = await this.getMatchStatusForUserWithParameters(userId, gameId, parameters);
    return result !== null;
  }

  async getMatchStatusForUserWithParameters(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<string | null> {
    const result = await this.database
      .selectFrom("matches as m")
      .innerJoin("lobbies as l", "l.matchId", "m.id")
      .innerJoin("gameVersions as gv", "m.gameVersionId", "gv.id")
      .select("m.status")
      .where("l.creatorUserId", "=", userId)
      .where("gv.gameId", "=", gameId)
      .where("m.status", "in", ["waiting", "active", "completed"])
      .where("m.isStudio", "=", false)
      .where(sql<boolean>`m.game_parameters @> ${JSON.stringify(parameters)}::jsonb`)
      .executeTakeFirst();

    return result?.status ?? null;
  }

  async findLatestMatchByCreatorWithParameters(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<{ matchId: number; playerCount: number; gameVersionId: number } | null> {
    const result = await this.database
      .selectFrom("matches as m")
      .innerJoin("lobbies as l", "l.matchId", "m.id")
      .innerJoin("gameVersions as gv", "m.gameVersionId", "gv.id")
      .select(["m.id as matchId", "m.playerCount", "m.gameVersionId"])
      .where("l.creatorUserId", "=", userId)
      .where("gv.gameId", "=", gameId)
      .where("m.status", "in", ["waiting", "active", "completed"])
      .where("m.isStudio", "=", false)
      .where(sql<boolean>`m.game_parameters @> ${JSON.stringify(parameters)}::jsonb`)
      .orderBy("m.updatedAt", "desc")
      .executeTakeFirst();

    if (!result) return null;
    return {
      matchId: result.matchId,
      playerCount: result.playerCount,
      gameVersionId: result.gameVersionId,
    };
  }

  async findLatestCompletedMatchByCreatorWithParameters(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<{ matchId: number; playerCount: number; gameVersionId: number } | null> {
    const result = await this.database
      .selectFrom("matches as m")
      .innerJoin("lobbies as l", "l.matchId", "m.id")
      .innerJoin("gameVersions as gv", "m.gameVersionId", "gv.id")
      .select(["m.id as matchId", "m.playerCount", "m.gameVersionId"])
      .where("l.creatorUserId", "=", userId)
      .where("gv.gameId", "=", gameId)
      .where("m.status", "=", "completed")
      .where("m.isStudio", "=", false)
      .where(sql<boolean>`m.game_parameters @> ${JSON.stringify(parameters)}::jsonb`)
      .orderBy("m.updatedAt", "desc")
      .executeTakeFirst();

    if (!result) return null;
    return {
      matchId: result.matchId,
      playerCount: result.playerCount,
      gameVersionId: result.gameVersionId,
    };
  }

  /**
   * Count non-studio matches where the user is the lobby creator.
   * Used for launch user game limits.
   */
  async countMatchesByCreator(userId: string): Promise<number> {
    const result = await this.database
      .selectFrom("matches as m")
      .innerJoin("lobbies as l", "l.matchId", "m.id")
      .select(({ fn }) => [fn.count<number>("m.id").as("count")])
      .where("l.creatorUserId", "=", userId)
      .where("m.isStudio", "=", false)
      .executeTakeFirstOrThrow();

    return Number(result.count);
  }

  async findPlayableMatchByUserIdAndGameId(
    userId: string,
    gameId: number,
    targetDate?: string,
    contentKey?: string,
  ): Promise<{ matchId: number; playerSlot: number } | null> {
    const game = await this.database
      .selectFrom("games")
      .select("manifest")
      .where("id", "=", gameId)
      .executeTakeFirst();

    const isDailyGame = game?.manifest?.playStyle === "daily";

    let query = this.database
      .selectFrom("matches")
      .innerJoin("lobbies", "lobbies.matchId", "matches.id")
      .innerJoin("lobbyPlayers", "lobbies.id", "lobbyPlayers.lobbyId")
      .innerJoin("gameVersions", "matches.gameVersionId", "gameVersions.id")
      .select(["matches.id as matchId", "lobbyPlayers.playerSlot"])
      .where("lobbyPlayers.userId", "=", userId)
      .where("gameVersions.gameId", "=", gameId)
      .where("matches.isStudio", "=", false);

    // contentKey or daily targetDate: include completed matches and filter by game_parameters
    if (contentKey) {
      query = query
        .where("matches.status", "in", ["waiting", "active", "completed"])
        .where(sql<boolean>`matches.game_parameters->>'contentKey' = ${contentKey}`);
    } else if (isDailyGame && targetDate) {
      query = query
        .where("matches.status", "in", ["waiting", "active", "completed"])
        .where(sql<boolean>`matches.game_parameters->>'targetDate' = ${targetDate}`);
    } else {
      query = query.where("matches.status", "in", ["waiting", "active"]);
    }

    const result = await query.orderBy("matches.updatedAt", "desc").executeTakeFirst();

    if (!result) return null;

    return {
      matchId: result.matchId,
      playerSlot: result.playerSlot,
    };
  }
}
