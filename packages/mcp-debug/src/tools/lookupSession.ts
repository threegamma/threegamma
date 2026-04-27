import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { sql } from "kysely";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, resolveSessionId, textResponse } from "./shared.js";

interface ConversationMetadata {
  modelKey?: string;
  devMode?: boolean;
  lastError?: {
    message: string;
    lastUserMessageId: number;
    recoverable: boolean;
    timestamp: string;
  };
  agentStatus?: "processing" | "idle";
  agentStatusUpdatedAt?: string;
  terminationReason?: string;
  terminatedAt?: string;
}

export function registerLookupSession(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "lookup_session",
    {
      description:
        "Get details about a Loom session by ID. Returns session metadata, linked game info, status, and any errors.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        sessionId: z.string().describe("The session public ID to look up"),
      },
    },
    async ({ env, sessionId }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const resolved = await resolveSessionId(database, sessionId, env);
      if (isErrorResponse(resolved)) return resolved;

      const conversation = await database
        .selectFrom("conversations")
        .selectAll()
        .where("id", "=", resolved.id)
        .executeTakeFirst();

      if (!conversation) {
        return textResponse(`Session ${sessionId} not found in ${env}`);
      }

      const metadata = conversation.metadata as ConversationMetadata | null;

      let game = null;
      let latestVersion = null;
      if (conversation.gameId) {
        game = await database
          .selectFrom("games")
          .select([
            "id",
            "title",
            "slug",
            sql<string>`(CASE
              WHEN published_game_version_id IS NOT NULL THEN 'published'
              WHEN current_build_id IS NOT NULL THEN 'building'
              ELSE 'unbuilt'
            END)`.as("status"),
            "createdAt",
            "updatedAt",
          ])
          .where("id", "=", conversation.gameId)
          .executeTakeFirst();

        latestVersion = await database
          .selectFrom("gameVersions")
          .select(["id", "version", "engine", "spec", "createdAt", "updatedAt"])
          .where("gameId", "=", conversation.gameId)
          .orderBy("version", "desc")
          .limit(1)
          .executeTakeFirst();
      }

      const messageCount = await database
        .selectFrom("loomMessages")
        .select(database.fn.count("id").as("count"))
        .where("sessionId", "=", resolved.id)
        .executeTakeFirst();

      const result = {
        environment: env,
        session: {
          id: conversation.publicId,
          type: conversation.type,
          status: conversation.status,
          createdAt: conversation.createdAt,
          updatedAt: conversation.updatedAt,
          gameId: conversation.gameId,
          sandboxId: conversation.sandboxId,
        },
        metadata: {
          // Fallback for sessions created before modelKey was persisted at session creation time.
          modelKey: metadata?.modelKey || "CLAUDE_4_5_OPUS",
          agentStatus: metadata?.agentStatus || null,
          agentStatusUpdatedAt: metadata?.agentStatusUpdatedAt || null,
          ...(metadata?.terminationReason && {
            terminationReason: metadata.terminationReason,
            terminatedAt: metadata.terminatedAt,
          }),
        },
        lastError: metadata?.lastError || null,
        game: game
          ? {
              id: game.id,
              title: game.title,
              slug: game.slug,
              status: game.status,
              createdAt: game.createdAt,
              updatedAt: game.updatedAt,
            }
          : null,
        latestVersion: latestVersion
          ? {
              id: latestVersion.id,
              version: latestVersion.version,
              engine: latestVersion.engine,
              hasSpec: latestVersion.spec != null,
              createdAt: latestVersion.createdAt,
              updatedAt: latestVersion.updatedAt,
            }
          : null,
        messageCount: Number(messageCount?.count || 0),
        braintrust: {
          query: `Use the braintrust MCP sql_query tool with object_type "project_logs", project "Conduit", shape "traces", where "metadata.sessionId = '${conversation.publicId}'"`,
        },
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
