import { logger } from "@fifth-door/logger";
import type { Insertable, Kysely, Selectable } from "kysely";
import type { Database, KyselyDatabase } from "../database";
import type { GenerationLogs } from "../types";

export type CreateGenerationLogData = Omit<Insertable<GenerationLogs>, "id" | "createdAt">;

export class GenerationLogRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: CreateGenerationLogData, txn: KyselyDatabase = this.database): Promise<void> {
    try {
      await txn
        .insertInto("generationLogs")
        .values({
          jobId: data.jobId,
          messageType: data.messageType,
          content: data.content,
          phase: data.phase,
          todoId: data.todoId,
        })
        .execute();

      logger.info(
        `📝 GenerationLogRepository.create: Created ${data.messageType} log for job ${data.jobId}`,
      );
    } catch (error) {
      logger.error(`❌ GenerationLogRepository.create failed for job ${data.jobId}`, error);
      throw error;
    }
  }

  async findByJobId(
    jobId: number,
    txn: KyselyDatabase = this.database,
  ): Promise<Selectable<GenerationLogs>[]> {
    try {
      return await txn
        .selectFrom("generationLogs")
        .selectAll()
        .where("jobId", "=", jobId)
        .orderBy("createdAt", "asc")
        .execute();
    } catch (error) {
      logger.error(`❌ GenerationLogRepository.findByJobId failed for job ${jobId}`, error);
      throw error;
    }
  }

  async getLastMessageForJob(
    jobId: number,
    txn: KyselyDatabase = this.database,
  ): Promise<Pick<
    Selectable<GenerationLogs>,
    "messageType" | "content" | "phase" | "todoId"
  > | null> {
    try {
      const lastLog = await txn
        .selectFrom("generationLogs")
        .select(["messageType", "content", "phase", "todoId"])
        .where("jobId", "=", jobId)
        .orderBy("createdAt", "desc")
        .limit(1)
        .executeTakeFirst();

      return lastLog || null;
    } catch (error) {
      logger.error(
        `❌ GenerationLogRepository.getLastMessageForJob failed for job ${jobId}`,
        error,
      );
      throw error;
    }
  }
}
