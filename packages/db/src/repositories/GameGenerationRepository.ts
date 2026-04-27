import { EventEmitter } from "node:events";
import { logger } from "@fifth-door/logger";
import type { Kysely } from "kysely";
import type { Database, KyselyDatabase } from "../database";
import type { Json } from "../types";
import { GameRepository } from "./GameRepository";
import { JobRepository } from "./JobRepository";

export class GameGenerationRepository {
  private database: Kysely<Database>;
  private gameRepository: GameRepository;
  private jobRepository: JobRepository;

  constructor(database: Kysely<Database>) {
    this.database = database;
    this.gameRepository = new GameRepository(database);
    this.jobRepository = new JobRepository(database);
  }

  async updateJobProgress(
    jobId: number,
    status: string,
    currentStep: string,
    progress: number,
    error?: string | null,
    result?: Json | null,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await this.jobRepository.update(
      jobId,
      {
        status,
        currentStep,
        progress,
        error,
        result,
        completedAt: status === "completed" || status === "failed" ? new Date() : null,
      },
      txn,
    );
  }

  async transitionGameToBuilt(gameId: number, txn: KyselyDatabase = this.database): Promise<void> {
    await this.gameRepository.transitionToBuilt(gameId, txn);
  }

  async transitionGameToFailed(
    gameId: number,
    _error: string,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await this.gameRepository.transitionBuildToFailed(gameId, txn);
  }

  createProgressEmitter(jobId: number, gameId?: number): EventEmitter {
    const progressEmitter = new EventEmitter();

    // Phase progress mapping for agent lifecycle events
    const PHASE_PROGRESS: Record<string, number> = {
      setup: 5,
      "game-definition": 20,
      helpers: 40,
      "state-tree": 55,
      assets: 70,
      layout: 85,
      validation: 95,
      complete: 100,
    };

    // Listen for assistant progress updates (Forge)
    progressEmitter.on(
      "assistantProgress",
      async (data: { assistantMessage: string; progressPercent: number }) => {
        const { assistantMessage, progressPercent } = data;
        await this.updateJobProgress(jobId, "running", assistantMessage, progressPercent);
      },
    );

    // Listen for phase transitions emitted by the agent
    progressEmitter.on(
      "phaseTransition",
      async (data: { oldPhase: string; newPhase: string; reasoning?: string; message: string }) => {
        const { newPhase, message } = data;
        const progress = PHASE_PROGRESS[newPhase] || 50;

        const phaseStatusMap: Record<string, string> = {
          setup: "Establishing workspace",
          "game-definition": "Creating game definition",
          helpers: "Implementing helper utilities",
          "state-tree": "Designing state tree",
          assets: "Preparing asset catalog",
          layout: "Building layout",
          validation: "Running validation and simulation",
          complete: "Finalizing generation",
        };

        const currentStepMessage = phaseStatusMap[newPhase] || "Processing";
        logger.info(`🔄 ${message}`);
        await this.updateJobProgress(jobId, "running", currentStepMessage, progress);
      },
    );

    // Listen for metadata events from the agent
    if (gameId) {
      progressEmitter.on(
        "metadataExtracted",
        async (data: { metadata: Record<string, unknown> }) => {
          try {
            await this.updateGameMetadata(gameId, data.metadata);
            logger.info(`📊 Updated game metadata for gameId: ${gameId}`);
          } catch (error) {
            logger.error(`❌ Failed to update game metadata for gameId: ${gameId}:`, error);
          }
        },
      );
    }

    return progressEmitter;
  }

  async updateGameMetadata(gameId: number, metadata: Record<string, unknown>): Promise<void> {
    await this.gameRepository.updateGameMetadata(gameId, metadata);
  }
}
