import { randomBytes } from "node:crypto";
import {
  LOBBY_SCHEMA,
  LOBBY_WITH_PLAYERS_SCHEMA,
  type Lobby,
  type LobbyWithPlayers,
} from "@fifth-door/schemas";
import { type Kysely, sql } from "kysely";
import type { Database } from "../database";

function generateLobbyPassword(length: number = 8): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  let password = "";

  // Ensure at least one letter
  const letterChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  password += letterChars[Math.floor(Math.random() * letterChars.length)];

  // Fill the rest with random characters
  for (let i = 1; i < length; i++) {
    password += chars[bytes[i] % chars.length];
  }

  // Shuffle the password to avoid predictable first character
  return password
    .split("")
    .sort(() => Math.random() - 0.5)
    .join("");
}

export class LobbyRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(params: {
    gameId: number;
    creatorUserId: string;
    name?: string;
    minPlayers: number;
    maxPlayers: number;
  }): Promise<Lobby> {
    // Generate random alphanumeric password (8 characters) with guaranteed letters
    const password = generateLobbyPassword();

    const lobby = await this.database
      .insertInto("lobbies")
      .values({
        gameId: params.gameId,
        creatorUserId: params.creatorUserId,
        name: params.name || null,
        status: "waiting",
        minPlayers: params.minPlayers,
        maxPlayers: params.maxPlayers,
        password,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return LOBBY_SCHEMA.parse(lobby);
  }

  async findById(id: number): Promise<Lobby | null> {
    const lobby = await this.database
      .selectFrom("lobbies")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    if (!lobby) return null;
    return LOBBY_SCHEMA.parse(lobby);
  }

  async findByIdWithPlayers(id: number): Promise<LobbyWithPlayers | null> {
    const lobby = await this.database
      .selectFrom("lobbies")
      .innerJoin("games", "lobbies.gameId", "games.id")
      .select([
        "lobbies.id",
        "lobbies.gameId",
        "lobbies.creatorUserId",
        "lobbies.name",
        "lobbies.password",
        "lobbies.status",
        "lobbies.maxPlayers",
        "lobbies.minPlayers",
        "lobbies.matchId",
        "lobbies.createdAt",
        "lobbies.updatedAt",
        "games.title as game.title",
        "games.slug as game.slug",
        "games.manifest as game.manifest",
        "games.coverImageUrl as game.coverImageUrl",
      ])
      .where("lobbies.id", "=", id)
      .executeTakeFirst();

    if (!lobby) return null;

    // Get active players for this lobby (exclude those who have left)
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
      .where("lobbyPlayers.lobbyId", "=", id)
      .where("lobbyPlayers.leftAt", "is", null)
      .orderBy("lobbyPlayers.playerSlot", "asc")
      .execute();

    const result = lobby as typeof lobby & {
      "game.title": string;
      "game.slug": string;
      "game.manifest": Record<string, unknown> | null;
      "game.coverImageUrl": string | null;
    };

    const manifest = (result["game.manifest"] ?? {}) as Record<string, unknown>;

    return LOBBY_WITH_PLAYERS_SCHEMA.parse({
      id: result.id,
      gameId: result.gameId,
      creatorUserId: result.creatorUserId,
      name: result.name,
      password: result.password,
      status: result.status,
      maxPlayers: result.maxPlayers,
      minPlayers: result.minPlayers,
      matchId: result.matchId,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
      players,
      game: {
        title: result["game.title"],
        slug: result["game.slug"],
        minPlayers: manifest.minPlayers ?? 2,
        maxPlayers: manifest.maxPlayers ?? 8,
        coverImageUrl: result["game.coverImageUrl"],
      },
    });
  }

  async findActiveByUserId(userId: string): Promise<LobbyWithPlayers[]> {
    // Find lobbies where user is a player (hasn't left) and either:
    // 1. No match has started yet (waiting room)
    // 2. Match exists but is not completed (active game)
    const lobbyIds = await this.database
      .selectFrom("lobbyPlayers")
      .innerJoin("lobbies", "lobbyPlayers.lobbyId", "lobbies.id")
      .leftJoin("matches", "lobbies.matchId", "matches.id")
      .select(["lobbies.id", "lobbies.updatedAt"])
      .distinct()
      .where("lobbyPlayers.userId", "=", userId)
      .where("lobbyPlayers.leftAt", "is", null)
      .where((eb) =>
        eb.or([
          // Waiting rooms (no match started)
          eb("lobbies.matchId", "is", null),
          // Active matches (not completed)
          eb("matches.status", "in", ["waiting", "active"]),
        ]),
      )
      .orderBy("lobbies.updatedAt", "desc")
      .execute();

    if (lobbyIds.length === 0) {
      return [];
    }

    const lobbyDetails = await Promise.all(lobbyIds.map((row) => this.findByIdWithPlayers(row.id)));

    return lobbyDetails.filter((lobby): lobby is LobbyWithPlayers => lobby !== null);
  }

  async updateStatus(id: number, status: "waiting" | "ready"): Promise<boolean> {
    const result = await this.database
      .updateTable("lobbies")
      .set({
        status,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .executeTakeFirst();

    return result.numUpdatedRows > 0n;
  }

  async setMatchId(id: number, matchId: number): Promise<boolean> {
    const result = await this.database
      .updateTable("lobbies")
      .set({
        matchId,
        updatedAt: new Date(),
      })
      .where("id", "=", id)
      .executeTakeFirst();

    return result.numUpdatedRows > 0n;
  }

  async findAllWithGame() {
    const lobbies = await this.database
      .selectFrom("lobbies")
      .innerJoin("games", "lobbies.gameId", "games.id")
      .select([
        "lobbies.id",
        "lobbies.status",
        "lobbies.maxPlayers",
        "lobbies.createdAt",
        "lobbies.updatedAt",
        "games.title as game.title",
        "games.slug as game.slug",
      ])
      .where("games.evaluation", "=", false)
      .orderBy(
        sql`
          CASE 
            WHEN lobbies.status = 'waiting' THEN 0
            WHEN lobbies.status = 'ready' THEN 1
            ELSE 2
          END
        `,
      )
      .orderBy("lobbies.updatedAt", "desc")
      .execute();

    // Transform flat result to nested structure
    return lobbies.map((lobby) => {
      const result = lobby as typeof lobby & {
        "game.title": string;
        "game.slug": string;
      };

      return {
        id: result.id,
        status: result.status,
        maxPlayers: result.maxPlayers,
        createdAt: result.createdAt,
        updatedAt: result.updatedAt,
        game: {
          title: result["game.title"],
          slug: result["game.slug"],
        },
      };
    });
  }
}
