import type { Kysely } from "kysely";
import type { Database } from "../database";

export class GameInviteRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(params: {
    fromUserId: string;
    toUserId: string;
    gameId: number;
    lobbyId: number;
    lobbyPassword: string;
  }) {
    return await this.database
      .insertInto("gameInvites")
      .values(params)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async listPendingForUser(userId: string) {
    return await this.database
      .selectFrom("gameInvites")
      .innerJoin("user", "user.id", "gameInvites.fromUserId")
      .innerJoin("games", "games.id", "gameInvites.gameId")
      .select([
        "gameInvites.id",
        "gameInvites.gameId",
        "gameInvites.lobbyId",
        "gameInvites.lobbyPassword",
        "gameInvites.createdAt",
        "user.name as fromUserName",
        "user.username as fromUserUsername",
        "user.avatarUrl as fromUserAvatarUrl",
        "games.title as gameTitle",
        "games.coverImageUrl as gameCoverImageUrl",
      ])
      .where("gameInvites.toUserId", "=", userId)
      .where("gameInvites.status", "=", "pending")
      .orderBy("gameInvites.createdAt", "desc")
      .execute();
  }

  async dismiss(id: number, userId: string) {
    await this.database
      .updateTable("gameInvites")
      .set({ status: "dismissed" })
      .where("id", "=", id)
      .where("toUserId", "=", userId)
      .execute();
  }

  async dismissAllForLobby(lobbyId: number, userId: string) {
    await this.database
      .updateTable("gameInvites")
      .set({ status: "dismissed" })
      .where("lobbyId", "=", lobbyId)
      .where("toUserId", "=", userId)
      .where("status", "=", "pending")
      .execute();
  }
}
