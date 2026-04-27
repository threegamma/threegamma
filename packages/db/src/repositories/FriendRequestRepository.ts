import type { Kysely, Selectable } from "kysely";
import type { Database } from "../database";
import type { FriendRequests } from "../types";

export type FriendRequest = Selectable<FriendRequests>;

export class FriendRequestRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findById(id: number, txn: Kysely<Database> = this.database) {
    return await txn
      .selectFrom("friendRequests")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async findPendingBetween(fromUserId: string, toUserId: string) {
    return await this.database
      .selectFrom("friendRequests")
      .selectAll()
      .where("fromUserId", "=", fromUserId)
      .where("toUserId", "=", toUserId)
      .where("status", "=", "pending")
      .executeTakeFirst();
  }

  async create(fromUserId: string, toUserId: string, txn: Kysely<Database> = this.database) {
    // Delete any previous terminal-state request so re-friending works
    await txn
      .deleteFrom("friendRequests")
      .where("fromUserId", "=", fromUserId)
      .where("toUserId", "=", toUserId)
      .where("status", "in", ["accepted", "declined", "canceled"])
      .execute();

    return await txn
      .insertInto("friendRequests")
      .values({ fromUserId, toUserId })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateStatus(
    id: number,
    status: "accepted" | "declined" | "canceled",
    txn: Kysely<Database> = this.database,
  ) {
    return await txn
      .updateTable("friendRequests")
      .set({ status })
      .where("id", "=", id)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async listIncoming(userId: string) {
    return await this.database
      .selectFrom("friendRequests")
      .innerJoin("user", "user.id", "friendRequests.fromUserId")
      .select([
        "friendRequests.id",
        "friendRequests.fromUserId",
        "friendRequests.status",
        "friendRequests.createdAt",
        "user.name as fromUserName",
        "user.username as fromUserUsername",
        "user.avatarUrl as fromUserAvatarUrl",
      ])
      .where("friendRequests.toUserId", "=", userId)
      .where("friendRequests.status", "=", "pending")
      .orderBy("friendRequests.createdAt", "desc")
      .execute();
  }

  async listOutgoing(userId: string) {
    return await this.database
      .selectFrom("friendRequests")
      .innerJoin("user", "user.id", "friendRequests.toUserId")
      .select([
        "friendRequests.id",
        "friendRequests.toUserId",
        "friendRequests.status",
        "friendRequests.createdAt",
        "user.name as toUserName",
        "user.username as toUserUsername",
        "user.avatarUrl as toUserAvatarUrl",
      ])
      .where("friendRequests.fromUserId", "=", userId)
      .where("friendRequests.status", "=", "pending")
      .orderBy("friendRequests.createdAt", "desc")
      .execute();
  }
}
