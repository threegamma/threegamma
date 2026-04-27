import { LOBBY_PLAYER_SCHEMA, type LobbyPlayer } from "@fifth-door/schemas";
import type { Kysely } from "kysely";
import type { Database } from "../database";

export class LobbyPlayerRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async getPlayersByLobby(lobbyId: number): Promise<LobbyPlayer[]> {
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
      .where("lobbyPlayers.lobbyId", "=", lobbyId)
      .where("lobbyPlayers.leftAt", "is", null)
      .orderBy("lobbyPlayers.playerSlot", "asc")
      .execute();

    return players.map((player) => LOBBY_PLAYER_SCHEMA.parse(player));
  }

  async addPlayer(params: {
    lobbyId: number;
    userId: string | null;
    playerSlot: number;
    playerType: "human" | "bot" | "local";
    botUsername?: string | null;
  }): Promise<LobbyPlayer> {
    const insertedPlayer = await this.database
      .insertInto("lobbyPlayers")
      .values({
        lobbyId: params.lobbyId,
        userId: params.userId,
        playerSlot: params.playerSlot,
        playerType: params.playerType,
        botUsername: params.botUsername ?? null,
        isReady: true, // All players (human and bot) are automatically ready when they join
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    // Get player with user information
    const player = await this.database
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
      .where("lobbyPlayers.id", "=", insertedPlayer.id)
      .executeTakeFirstOrThrow();

    return LOBBY_PLAYER_SCHEMA.parse(player);
  }

  async removePlayer(lobbyId: number, playerSlot: number): Promise<boolean> {
    const result = await this.database
      .updateTable("lobbyPlayers")
      .set({ leftAt: new Date() })
      .where("lobbyId", "=", lobbyId)
      .where("playerSlot", "=", playerSlot)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    const wasRemoved = result.numUpdatedRows > 0n;

    if (wasRemoved) {
      await this.renumberPlayersAfterSlot(lobbyId, playerSlot);
    }

    return wasRemoved;
  }

  async setReady(lobbyId: number, userId: string, isReady: boolean): Promise<boolean> {
    const result = await this.database
      .updateTable("lobbyPlayers")
      .set({ isReady })
      .where("lobbyId", "=", lobbyId)
      .where("userId", "=", userId)
      .where("leftAt", "is", null)
      .where("playerType", "=", "human") // Only humans can change ready status
      .executeTakeFirst();

    return result.numUpdatedRows > 0n;
  }

  async findPlayerByUserAndLobby(userId: string, lobbyId: number): Promise<LobbyPlayer | null> {
    const player = await this.database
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
      .where("lobbyPlayers.userId", "=", userId)
      .where("lobbyPlayers.lobbyId", "=", lobbyId)
      .where("lobbyPlayers.leftAt", "is", null)
      .executeTakeFirst();

    if (!player) return null;

    return LOBBY_PLAYER_SCHEMA.parse(player);
  }

  async getPlayerCount(lobbyId: number): Promise<number> {
    const result = await this.database
      .selectFrom("lobbyPlayers")
      .select(({ fn }) => [fn.count<number>("id").as("count")])
      .where("lobbyId", "=", lobbyId)
      .where("leftAt", "is", null)
      .executeTakeFirstOrThrow();

    return Number(result.count);
  }

  async getNextAvailableSlot(lobbyId: number): Promise<number> {
    const usedSlots = await this.database
      .selectFrom("lobbyPlayers")
      .select("playerSlot")
      .where("lobbyId", "=", lobbyId)
      .where("leftAt", "is", null)
      .orderBy("playerSlot", "asc")
      .execute();

    const usedSlotNumbers = usedSlots.map((slot) => slot.playerSlot).sort((a, b) => a - b);

    // Find the first gap in the sequence, or return the next number
    for (let i = 1; i <= usedSlotNumbers.length + 1; i++) {
      if (!usedSlotNumbers.includes(i)) {
        return i;
      }
    }

    return 1; // Fallback, shouldn't reach here
  }

  async areAllPlayersReady(lobbyId: number): Promise<boolean> {
    const result = await this.database
      .selectFrom("lobbyPlayers")
      .select(({ fn }) => [
        fn.count<number>("id").as("total"),
        fn.count<number>("id").filterWhere("isReady", "=", true).as("ready"),
      ])
      .where("lobbyId", "=", lobbyId)
      .where("leftAt", "is", null)
      .where("playerType", "=", "human") // Only check human players
      .executeTakeFirstOrThrow();

    const total = Number(result.total);
    const ready = Number(result.ready);

    return total > 0 && total === ready;
  }

  // Remove player by userId (when they leave)
  async removePlayerByUser(lobbyId: number, userId: string): Promise<boolean> {
    const player = await this.database
      .selectFrom("lobbyPlayers")
      .select("playerSlot")
      .where("lobbyId", "=", lobbyId)
      .where("userId", "=", userId)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    if (!player) {
      return false;
    }

    const result = await this.database
      .updateTable("lobbyPlayers")
      .set({ leftAt: new Date() })
      .where("lobbyId", "=", lobbyId)
      .where("userId", "=", userId)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    const wasRemoved = result.numUpdatedRows > 0n;

    if (wasRemoved) {
      await this.renumberPlayersAfterSlot(lobbyId, player.playerSlot);
    }

    return wasRemoved;
  }

  async isBot(lobbyId: number, playerId: number): Promise<boolean> {
    const player = await this.database
      .selectFrom("lobbyPlayers")
      .select("playerType")
      .where("lobbyId", "=", lobbyId)
      .where("playerSlot", "=", playerId)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    return player?.playerType === "bot";
  }

  async setPlayerType(
    lobbyId: number,
    playerSlot: number,
    playerType: "human" | "bot" | "local",
  ): Promise<boolean> {
    const result = await this.database
      .updateTable("lobbyPlayers")
      .set({ playerType })
      .where("lobbyId", "=", lobbyId)
      .where("playerSlot", "=", playerSlot)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    return result.numUpdatedRows > 0n;
  }

  async getBotSlots(lobbyId: number): Promise<number[]> {
    const players = await this.database
      .selectFrom("lobbyPlayers")
      .select("playerSlot")
      .where("lobbyId", "=", lobbyId)
      .where("playerType", "=", "bot")
      .where("leftAt", "is", null)
      .orderBy("playerSlot", "asc")
      .execute();

    return players.map((p) => p.playerSlot);
  }

  async removeAllPlayers(lobbyId: number): Promise<number> {
    const result = await this.database
      .updateTable("lobbyPlayers")
      .set({ leftAt: new Date() })
      .where("lobbyId", "=", lobbyId)
      .where("leftAt", "is", null)
      .executeTakeFirst();

    return Number(result.numUpdatedRows);
  }

  private async renumberPlayersAfterSlot(lobbyId: number, removedSlot: number): Promise<void> {
    const playersToRenumber = await this.database
      .selectFrom("lobbyPlayers")
      .select(["id", "playerSlot"])
      .where("lobbyId", "=", lobbyId)
      .where("playerSlot", ">", removedSlot)
      .where("leftAt", "is", null)
      .orderBy("playerSlot", "asc")
      .execute();

    for (const player of playersToRenumber) {
      await this.database
        .updateTable("lobbyPlayers")
        .set({ playerSlot: player.playerSlot - 1 })
        .where("id", "=", player.id)
        .execute();
    }
  }
}
