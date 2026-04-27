import type { Kysely } from "kysely";
import type { Database } from "../database";

export class FriendshipRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async areFriends(userIdA: string, userIdB: string) {
    const row = await this.database
      .selectFrom("friendships")
      .select("id")
      .where("userId", "=", userIdA)
      .where("friendUserId", "=", userIdB)
      .executeTakeFirst();
    return !!row;
  }

  async createPair(userIdA: string, userIdB: string, txn: Kysely<Database>) {
    await txn
      .insertInto("friendships")
      .values([
        { userId: userIdA, friendUserId: userIdB },
        { userId: userIdB, friendUserId: userIdA },
      ])
      .execute();
  }

  async removePair(userIdA: string, userIdB: string) {
    await this.database
      .deleteFrom("friendships")
      .where((eb) =>
        eb.or([
          eb.and([eb("userId", "=", userIdA), eb("friendUserId", "=", userIdB)]),
          eb.and([eb("userId", "=", userIdB), eb("friendUserId", "=", userIdA)]),
        ]),
      )
      .execute();
  }

  async listFriends(userId: string) {
    return await this.database
      .selectFrom("friendships")
      .innerJoin("user", "user.id", "friendships.friendUserId")
      .select([
        "user.id",
        "user.name",
        "user.username",
        "user.avatarUrl",
        "friendships.createdAt as friendshipCreatedAt",
      ])
      .where("friendships.userId", "=", userId)
      .orderBy("friendships.createdAt", "desc")
      .execute();
  }

  async getFriendUserIds(userId: string) {
    const rows = await this.database
      .selectFrom("friendships")
      .select("friendUserId")
      .where("userId", "=", userId)
      .execute();
    return rows.map((r) => r.friendUserId);
  }
}
