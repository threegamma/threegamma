import { type ChildProcess, spawn } from "node:child_process";
import { join } from "node:path";
import { createDatabase, type KyselyDatabase } from "@fifth-door/db";
import { DenoTestGameRunner } from "@fifth-door/loom/runtime/DenoTestGameRunner";
import { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerGetEmbeddingCalls } from "./tools/getEmbeddingCalls.js";
import { registerGetGameCode } from "./tools/getGameCode.js";
import { registerGetGameContent } from "./tools/getGameContent.js";
import { registerGetGameImages } from "./tools/getGameImages.js";
import { registerGetLlmCalls } from "./tools/getLlmCalls.js";
import { registerGetMatchResults } from "./tools/getMatchResults.js";
import { registerGetMatchSnapshots } from "./tools/getMatchSnapshots.js";
import { registerGetSessionMessages } from "./tools/getSessionMessages.js";
import { registerLookupMatch } from "./tools/lookupMatch.js";
import { registerLookupSession } from "./tools/lookupSession.js";
import { registerRunGame } from "./tools/runGame.js";
import { registerSandboxExec } from "./tools/sandboxExec.js";
import { registerSearchSessions } from "./tools/searchSessions.js";

export type Environment = "local" | "prod";

export interface DatabaseManager {
  getDatabase(env: Environment): KyselyDatabase;
  getAvailableEnvironments(): Environment[];
}

// ---------------------------------------------------------------------------
// Deno sidecar (lazy-started on first game session)
// ---------------------------------------------------------------------------

let denoSidecar: ChildProcess | null = null;
let denoPool: DenoPoolManager | null = null;
let runner: DenoTestGameRunner | null = null;

async function getRunner(): Promise<DenoTestGameRunner> {
  if (runner) return runner;

  const workspaceRoot = await findWorkspaceRoot();
  const denoWorkerDir = join(workspaceRoot, "packages/deno-worker");
  const port = process.env.MCP_DENO_PORT || "4447";
  const socketPath = process.env.LOOM_SOCKET_PATH || `/tmp/loom-deno-worker-${port}.sock`;

  denoSidecar = spawn(
    "deno",
    ["run", "--no-prompt", "--unstable-sloppy-imports", "-P", "src/main.ts"],
    {
      cwd: denoWorkerDir,
      env: { ...process.env, PORT: port, LOG_SERVICE: "MCP_DENO" },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  denoSidecar.on("exit", (code) => {
    if (runner) {
      console.error(`Deno sidecar exited unexpectedly (code ${code})`);
    }
  });

  denoPool = new DenoPoolManager({ socketPath });

  try {
    await denoPool.start();
  } catch (err) {
    denoSidecar.kill();
    denoSidecar = null;
    denoPool = null;
    throw new Error(
      `Failed to start Deno sidecar. Ensure 'deno' is on PATH.\n` +
        `Original error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  runner = new DenoTestGameRunner(denoPool);
  return runner;
}

function shutdown(): void {
  runner?.destroyAll();
  runner = null;
  denoPool = null;
  if (denoSidecar) {
    denoSidecar.kill();
    denoSidecar = null;
  }
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

function ensureSslMode(connectionString: string): string {
  const isLocalhost = /localhost|127\.0\.0\.1/i.test(connectionString);
  if (isLocalhost) {
    return connectionString;
  }
  if (connectionString.includes("sslmode=")) {
    return connectionString;
  }
  const separator = connectionString.includes("?") ? "&" : "?";
  return `${connectionString}${separator}sslmode=require`;
}

function createDatabaseManager(): DatabaseManager {
  const databases = new Map<Environment, KyselyDatabase>();

  const envVars: Record<Environment, string> = {
    local: "LOCAL_DATABASE_URL",
    prod: "PROD_READ_REPLICA_URL",
  };

  return {
    getDatabase(env: Environment): KyselyDatabase {
      const cached = databases.get(env);
      if (cached) {
        return cached;
      }

      const envVar = envVars[env];
      const url = process.env[envVar];
      if (!url) {
        throw new Error(
          `${envVar} environment variable is not set. Cannot connect to ${env} database.`,
        );
      }

      const db = createDatabase(ensureSslMode(url));
      databases.set(env, db);
      return db;
    },

    getAvailableEnvironments(): Environment[] {
      return (Object.entries(envVars) as [Environment, string][])
        .filter(([_, envVar]) => !!process.env[envVar])
        .map(([env]) => env);
    },
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const dbManager = createDatabaseManager();
  const available = dbManager.getAvailableEnvironments();

  if (available.length === 0) {
    console.error(
      "Warning: No database URLs configured. Set LOCAL_DATABASE_URL and/or PROD_READ_REPLICA_URL.",
    );
  }

  const server = new McpServer({
    name: "fifth-door-debug",
    version: "0.0.1",
  });

  registerLookupSession(server, dbManager);
  registerGetSessionMessages(server, dbManager);
  registerLookupMatch(server, dbManager);
  registerGetMatchResults(server, dbManager);
  registerGetMatchSnapshots(server, dbManager);
  registerGetLlmCalls(server, dbManager);
  registerGetEmbeddingCalls(server, dbManager);
  registerGetGameCode(server, dbManager);
  registerGetGameContent(server, dbManager);
  registerGetGameImages(server, dbManager);
  registerSearchSessions(server, dbManager);
  registerSandboxExec(server, dbManager);
  registerRunGame(server, dbManager, getRunner);

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

process.on("exit", shutdown);
process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});

main().catch((error) => {
  console.error("Failed to start MCP server:", error);
  process.exit(1);
});
