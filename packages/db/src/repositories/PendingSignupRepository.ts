import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface PendingSignup {
  id: number;
  launchUserId: string;
  email: string;
  token: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export class PendingSignupRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async deleteExpired(now: Date = new Date()) {
    await this.database.deleteFrom("pendingSignups").where("expiresAt", "<=", now).execute();
  }

  async findActiveByToken(token: string, now: Date = new Date()) {
    return await this.database
      .selectFrom("pendingSignups")
      .selectAll()
      .where("token", "=", token)
      .where("expiresAt", ">", now)
      .executeTakeFirst();
  }

  async findActiveByEmail(email: string, now: Date = new Date()) {
    return await this.database
      .selectFrom("pendingSignups")
      .selectAll()
      .where("email", "=", email)
      .where("expiresAt", ">", now)
      .executeTakeFirst();
  }

  async deleteByLaunchUserId(launchUserId: string) {
    await this.database
      .deleteFrom("pendingSignups")
      .where("launchUserId", "=", launchUserId)
      .execute();
  }

  async create(params: { launchUserId: string; email: string; token: string; expiresAt: Date }) {
    return await this.database
      .insertInto("pendingSignups")
      .values(params)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async deleteById(id: number) {
    await this.database.deleteFrom("pendingSignups").where("id", "=", id).execute();
  }
}
