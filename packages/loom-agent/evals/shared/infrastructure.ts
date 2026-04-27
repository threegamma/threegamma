import { type ChildProcess, spawn } from "node:child_process";
import { join } from "node:path";
import { createDatabase } from "@fifth-door/db";
import { ModelPricesRepository } from "@fifth-door/db/repositories";
import type { ModelPricing } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { DenoTestGameRunner } from "@fifth-door/loom/runtime/DenoTestGameRunner";
import { LoomSearchService } from "@fifth-door/loom/search";
import { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import { SandboxService } from "@fifth-door/sandbox";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

/**
 * Manages shared infrastructure for Loom agent evals:
 * Deno sidecar process, DenoPoolManager, SandboxService, LoomSearchService.
 *
 * Call `start()` before running tasks and `shutdown()` when done.
 */
export class EvalInfrastructure {
  readonly sandboxService = new SandboxService();
  readonly loomSearchService = new LoomSearchService();
  readonly denoPool: DenoPoolManager;
  readonly modelPrices = new Map<string, ModelPricing>();

  private denoSidecar: ChildProcess | null = null;
  private startPromise: Promise<void> | null = null;
  private readonly denoPort: string;
  private readonly socketPath: string;

  constructor(options: { denoPort?: string } = {}) {
    this.denoPort = options.denoPort || process.env.EVAL_DENO_PORT || "4446";
    this.socketPath = process.env.LOOM_SOCKET_PATH || `/tmp/loom-deno-worker-${this.denoPort}.sock`;
    this.denoPool = new DenoPoolManager({ socketPath: this.socketPath });
  }

  async start(): Promise<void> {
    if (!this.startPromise) {
      this.startPromise = this.doStart();
    }
    return this.startPromise;
  }

  private async doStart(): Promise<void> {
    const workspaceRoot = await findWorkspaceRoot();
    const denoWorkerDir = join(workspaceRoot, "packages/deno-worker");

    this.denoSidecar = spawn(
      "deno",
      ["run", "--no-prompt", "--unstable-sloppy-imports", "-P", "src/main.ts"],
      {
        cwd: denoWorkerDir,
        env: {
          ...process.env,
          PORT: this.denoPort,
          LOG_SERVICE: "EVAL_DENO",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );

    this.denoSidecar.stderr?.on("data", (data: Buffer) => {
      const msg = data.toString().trim();
      if (msg) logger.debug(`[deno-sidecar] ${msg}`);
    });

    this.denoSidecar.on("exit", (code) => {
      if (this.startPromise) {
        logger.error("Deno sidecar exited unexpectedly", { code });
      }
    });

    try {
      await this.denoPool.start();
      logger.info("Deno sidecar started for eval", {
        port: this.denoPort,
        socketPath: this.socketPath,
      });
    } catch (err) {
      this.denoSidecar.kill();
      this.denoSidecar = null;
      this.startPromise = null;
      throw new Error(
        `Failed to start Deno sidecar. Ensure 'deno' is on PATH.\n` +
          `Original error: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    await this.loadModelPrices();
  }

  createGameRunner(): DenoTestGameRunner {
    return new DenoTestGameRunner(this.denoPool);
  }

  private async loadModelPrices(): Promise<void> {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) {
      logger.warn("DATABASE_URL not set, cost metrics will be zero");
      return;
    }
    const db = createDatabase(dbUrl);
    try {
      const repo = new ModelPricesRepository(db);
      const rows = await repo.findAll();
      for (const row of rows) {
        this.modelPrices.set(row.modelKey, {
          input: Number(row.input),
          output: Number(row.output),
          cacheWrites: Number(row.cacheWrites),
          cacheReads: Number(row.cacheReads),
        });
      }
      logger.info(`Loaded ${this.modelPrices.size} model prices from database`);
    } finally {
      await db.destroy();
    }
  }

  async shutdown(): Promise<void> {
    if (this.startPromise) {
      await this.denoPool.shutdown();
      this.startPromise = null;
    }
    if (this.denoSidecar) {
      this.denoSidecar.kill();
      this.denoSidecar = null;
    }
  }
}
