import type { Kysely } from "kysely";
import type { Database } from "../database";

export type ChangesetStatus = "pending" | "running" | "completed" | "failed";
export type ChangesetSource = "builder-plan" | "chat-command" | "manual";

export interface Changeset {
  id: number;
  source: ChangesetSource;
  gameId: number;
  sourceGameVersionId: number;
  resultGameVersionId: number | null;
  jobId: number | null;
  status: ChangesetStatus;
  currentStep: string | null;
  progress: number;
  errorMessage: string | null;
  executionLog: unknown;
  code: string | null;
  diff: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateChangesetData {
  source?: ChangesetSource;
  gameId: number;
  sourceGameVersionId: number;
  jobId?: number;
  status?: ChangesetStatus;
}

export interface UpdateChangesetData {
  status?: ChangesetStatus;
  currentStep?: string | null;
  progress?: number;
  errorMessage?: string | null;
  executionLog?: unknown;
  code?: string | null;
  diff?: string | null;
  resultGameVersionId?: number | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
}

export class ChangesetRepository {
  constructor(private database: Kysely<Database>) {}

  async create(data: CreateChangesetData): Promise<Changeset> {
    const [changeset] = await this.database
      .insertInto("changesets")
      .values({
        source: data.source || "builder-plan",
        gameId: data.gameId,
        sourceGameVersionId: data.sourceGameVersionId,
        jobId: data.jobId || null,
        status: data.status || "pending",
      })
      .returningAll()
      .execute();

    return this.mapToChangeset(changeset);
  }

  async findById(id: number): Promise<Changeset | null> {
    const changeset = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return changeset ? this.mapToChangeset(changeset) : null;
  }

  async findByGameId(gameId: number): Promise<Changeset[]> {
    const changesets = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("gameId", "=", gameId)
      .orderBy("createdAt", "desc")
      .execute();

    return changesets.map(this.mapToChangeset);
  }

  async findByResultGameVersionId(
    gameId: number,
    resultVersionId: number,
  ): Promise<Changeset | null> {
    const changeset = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("resultGameVersionId", "=", resultVersionId)
      .where("status", "=", "completed")
      .orderBy("completedAt", "desc")
      .executeTakeFirst();

    return changeset ? this.mapToChangeset(changeset) : null;
  }

  async findByJobId(jobId: number): Promise<Changeset | null> {
    const changeset = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("jobId", "=", jobId)
      .executeTakeFirst();

    return changeset ? this.mapToChangeset(changeset) : null;
  }

  async findByStatus(status: ChangesetStatus): Promise<Changeset[]> {
    const changesets = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("status", "=", status)
      .orderBy("createdAt", "desc")
      .execute();

    return changesets.map(this.mapToChangeset);
  }

  async findBySource(source: ChangesetSource): Promise<Changeset[]> {
    const changesets = await this.database
      .selectFrom("changesets")
      .selectAll()
      .where("source", "=", source)
      .orderBy("createdAt", "desc")
      .execute();

    return changesets.map(this.mapToChangeset);
  }

  async update(id: number, data: UpdateChangesetData): Promise<Changeset | null> {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (data.resultGameVersionId !== undefined) {
      updateData.resultGameVersionId = data.resultGameVersionId;
    }
    if (data.status !== undefined) {
      updateData.status = data.status;
    }
    if (data.currentStep !== undefined) {
      updateData.currentStep = data.currentStep;
    }
    if (data.progress !== undefined) {
      updateData.progress = data.progress;
    }
    if (data.errorMessage !== undefined) {
      updateData.errorMessage = data.errorMessage;
    }
    if (data.executionLog !== undefined) {
      updateData.executionLog = JSON.stringify(data.executionLog);
    }
    if (data.code !== undefined) {
      updateData.code = data.code;
    }
    if (data.diff !== undefined) {
      updateData.diff = data.diff;
    }
    if (data.startedAt !== undefined) {
      updateData.startedAt = data.startedAt;
    }
    if (data.completedAt !== undefined) {
      updateData.completedAt = data.completedAt;
    }

    const [changeset] = await this.database
      .updateTable("changesets")
      .set(updateData)
      .where("id", "=", id)
      .returningAll()
      .execute();

    return changeset ? this.mapToChangeset(changeset) : null;
  }

  async updateStatus(id: number, status: ChangesetStatus): Promise<Changeset | null> {
    const updateData: Record<string, unknown> = {
      status,
      updatedAt: new Date(),
    };

    if (status === "running") {
      updateData.startedAt = new Date();
    }
    if (status === "completed" || status === "failed") {
      updateData.completedAt = new Date();
    }

    const [changeset] = await this.database
      .updateTable("changesets")
      .set(updateData)
      .where("id", "=", id)
      .returningAll()
      .execute();

    return changeset ? this.mapToChangeset(changeset) : null;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.database.deleteFrom("changesets").where("id", "=", id).execute();

    return result.length > 0;
  }

  private mapToChangeset(row: Record<string, unknown>): Changeset {
    return {
      id: row.id as number,
      source: row.source as ChangesetSource,
      gameId: row.gameId as number,
      sourceGameVersionId: row.sourceGameVersionId as number,
      resultGameVersionId: row.resultGameVersionId as number | null,
      jobId: row.jobId as number | null,
      status: row.status as ChangesetStatus,
      currentStep: row.currentStep as string | null,
      progress: row.progress as number,
      errorMessage: row.errorMessage as string | null,
      executionLog: row.executionLog,
      code: row.code as string | null,
      diff: row.diff as string | null,
      startedAt: row.startedAt as Date | null,
      completedAt: row.completedAt as Date | null,
      createdAt: row.createdAt as Date,
      updatedAt: row.updatedAt as Date,
    };
  }
}
