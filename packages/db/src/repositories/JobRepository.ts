import { logger } from "@fifth-door/logger";
import type { Kysely, Selectable } from "kysely";
import type { Database, KyselyDatabase } from "../database";
import type { Jobs } from "../types";

export class JobRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: {
    externalId?: string;
    type: string;
    status: string;
    gameId: number | null;
    currentStep: string;
    totalSteps?: number;
    completedSteps?: number;
    progress: number;
  }) {
    const result = await this.database
      .insertInto("jobs")
      .values({
        externalId: data.externalId,
        type: data.type,
        status: data.status,
        gameId: data.gameId,
        currentStep: data.currentStep,
        totalSteps: data.totalSteps,
        completedSteps: data.completedSteps,
        progress: data.progress,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return result;
  }

  async findById(id: number) {
    return await this.database
      .selectFrom("jobs")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async findByGameId(gameId: number, types?: string[]) {
    let query = this.database.selectFrom("jobs").selectAll().where("gameId", "=", gameId);

    if (types && types.length > 0) {
      query = query.where("type", "in", types);
    }

    return await query.orderBy("createdAt", "desc").executeTakeFirst();
  }

  async findActiveJobsByGameId(gameId: number, types?: string[]) {
    let query = this.database
      .selectFrom("jobs")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("status", "in", ["queued", "running"]);

    if (types && types.length > 0) {
      query = query.where("type", "in", types);
    }

    return await query.orderBy("createdAt", "desc").execute();
  }

  async update(
    id: number,
    data: Partial<
      Pick<
        Selectable<Jobs>,
        | "externalId"
        | "type"
        | "status"
        | "gameId"
        | "currentStep"
        | "progress"
        | "error"
        | "completedAt"
        | "result"
      >
    >,
    txn: KyselyDatabase = this.database,
  ) {
    try {
      const updateData: Record<string, unknown> = {
        updatedAt: new Date(),
      };

      if (data.externalId !== undefined) {
        updateData.externalId = data.externalId;
      }
      if (data.type !== undefined) {
        updateData.type = data.type;
      }
      if (data.status !== undefined) {
        updateData.status = data.status;
      }
      if (data.gameId !== undefined) {
        updateData.gameId = data.gameId;
      }
      if (data.currentStep !== undefined) {
        updateData.currentStep = data.currentStep;
      }
      if (data.progress !== undefined) {
        updateData.progress = data.progress;
      }
      if (data.error !== undefined) {
        updateData.error = data.error;
      }
      if (data.completedAt !== undefined) {
        updateData.completedAt = data.completedAt;
      }
      if (data.result !== undefined) {
        updateData.result = data.result ? JSON.stringify(data.result) : null;
      }

      const updatedJob = await txn
        .updateTable("jobs")
        .set(updateData)
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      logger.info(`🔄 JobRepository.update: Updated job ${id}`);

      return updatedJob ? [updatedJob] : [];
    } catch (error) {
      logger.error(`❌ JobRepository.update failed for job ${id}`, error);
      throw error;
    }
  }

  async updateStatus(id: number, status: string, txn: KyselyDatabase = this.database) {
    try {
      const updatedJob = await txn
        .updateTable("jobs")
        .set({
          status: status,
          updatedAt: new Date(),
        })
        .where("id", "=", id)
        .returningAll()
        .executeTakeFirst();

      logger.info(`🔄 JobRepository.updateStatus: Updated job ${id} to status ${status}`);

      return updatedJob ? [updatedJob] : [];
    } catch (error) {
      logger.error(`❌ JobRepository.updateStatus failed for job ${id}`, error);
      throw error;
    }
  }

  async findActiveRemixJobsForUser(userId: string) {
    // Find active remix-modification jobs for games owned by this user
    // Only show jobs from the last 24 hours to avoid showing stale/stuck jobs
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    return await this.database
      .selectFrom("jobs")
      .innerJoin("games", "jobs.gameId", "games.id")
      .select([
        "jobs.id",
        "jobs.gameId",
        "jobs.type",
        "jobs.status",
        "jobs.currentStep",
        "jobs.progress",
        "jobs.createdAt",
        "games.title as gameTitle",
      ])
      .where("games.ownerUserId", "=", userId)
      .where("jobs.type", "=", "remix-modification")
      .where("jobs.status", "in", ["pending", "running"])
      .where("jobs.createdAt", ">", twentyFourHoursAgo)
      .orderBy("jobs.createdAt", "desc")
      .execute();
  }
}
