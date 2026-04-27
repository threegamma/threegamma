import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { SandboxService } from "../../../sandbox/src/SandboxService.js";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, resolveSessionId, textResponse } from "./shared.js";

export function registerSandboxExec(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "sandbox_exec",
    {
      description:
        "Run a shell command on a live E2B sandbox. Resolve from session ID or provide sandbox ID directly.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        sessionId: z.string().optional().describe("Session public ID used to resolve sandbox ID"),
        sandboxId: z.string().optional().describe("Sandbox ID (if already known)"),
        command: z.string().describe("Shell command to execute on the sandbox"),
      },
    },
    async ({ env, sessionId, sandboxId, command }) => {
      if (!sessionId && !sandboxId) {
        return textResponse("Must provide one of: sessionId or sandboxId");
      }

      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      let resolvedSandboxId = sandboxId ?? null;

      if (!resolvedSandboxId && sessionId) {
        const result = await resolveSessionId(database, sessionId, env);
        if (isErrorResponse(result)) return result;

        const conversation = await database
          .selectFrom("conversations")
          .select("sandboxId")
          .where("id", "=", result.id)
          .executeTakeFirst();

        if (!conversation?.sandboxId) {
          return textResponse(`Session ${sessionId} has no sandboxId in ${env}`);
        }

        resolvedSandboxId = conversation.sandboxId;
      }

      if (!resolvedSandboxId) {
        return textResponse("Unable to resolve sandboxId");
      }

      if (!process.env.E2B_API_KEY) {
        return textResponse(
          "E2B_API_KEY is not set. Add it to the fifth-door-debug env in ~/.cursor/mcp.json and restart Cursor.",
        );
      }

      const sandboxService = new SandboxService();
      const sandbox = await sandboxService.connect(resolvedSandboxId);
      const result = await sandbox.executeCommand(command);

      return textResponse(
        JSON.stringify(
          {
            sandboxId: resolvedSandboxId,
            command,
            exitCode: result.exitCode,
            stdout: result.stdout,
            stderr: result.stderr,
          },
          null,
          2,
        ),
      );
    },
  );
}
