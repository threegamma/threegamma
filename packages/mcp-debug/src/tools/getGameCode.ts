import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import {
  getDatabase,
  isErrorResponse,
  resolveGameSpec,
  resolveGameVersion,
  textResponse,
} from "./shared.js";

export function registerGetGameCode(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_game_code",
    {
      description:
        "Export a game version's source files to a local directory. Returns the directory path and file listing — use your file reading tools to inspect individual files. Excludes compiled dist/ bundles. Can look up by version ID, session ID, or game ID.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        versionId: z.number().optional().describe("The game_version ID to fetch"),
        sessionId: z
          .string()
          .optional()
          .describe("Session public ID - will fetch latest version for the linked game"),
        gameId: z
          .number()
          .optional()
          .describe("Game ID - will fetch latest version unless version specified"),
        version: z.number().optional().describe("Specific version number (use with gameId)"),
      },
    },
    async ({ env, versionId, sessionId, gameId, version }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const resolved = await resolveGameVersion(
        database,
        { sessionId, gameId, versionId, version },
        env,
      );
      if (isErrorResponse(resolved)) return resolved;

      const game = await database
        .selectFrom("games")
        .select(["title", "slug"])
        .where("id", "=", resolved.gameId)
        .executeTakeFirst();

      const files = Object.fromEntries(
        Object.entries(resolved.files).filter(
          ([path]) => !path.startsWith("dist/") && !path.startsWith("scripts/"),
        ),
      );

      const sanitizedTitle = game?.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "unknown";
      const thisFile = fileURLToPath(import.meta.url);
      const workspaceRoot = resolve(dirname(thisFile), "../../../..");
      const exportDir = join(
        workspaceRoot,
        "tmp/loom",
        `${resolved.gameId}-v${resolved.version}-${sanitizedTitle}`,
      );
      mkdirSync(exportDir, { recursive: true });

      const fileSizes: { path: string; lines: number }[] = [];
      for (const [filename, content] of Object.entries(files)) {
        const filePath = join(exportDir, filename);
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, content, "utf-8");
        fileSizes.push({ path: filename, lines: content.split("\n").length });
      }

      const spec = resolved.spec ?? (await resolveGameSpec(database, resolved.gameId));
      if (spec) {
        writeFileSync(join(exportDir, "SPEC.md"), spec, "utf-8");
      }

      const summary = [
        `Game: ${game?.title || "Unknown"}`,
        `Version: ${resolved.version} (ID: ${resolved.versionId})`,
        `Environment: ${env}`,
        `Exported to: ${exportDir}`,
        spec ? `Spec: written to SPEC.md (${spec.split("\n").length} lines)` : "Spec: none",
        "",
        `Files (${fileSizes.length}):`,
        ...fileSizes.map((f) => `  ${f.path} (${f.lines} lines)`),
        "",
        "Read individual files from the exported directory to inspect game code.",
      ].join("\n");

      return textResponse(summary);
    },
  );
}
