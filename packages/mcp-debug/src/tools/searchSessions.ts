import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

interface ConversationMetadata {
  lastError?: {
    message: string;
    timestamp: string;
  };
  agentStatus?: string;
}

export function registerSearchSessions(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "search_sessions",
    {
      description:
        "Search for Loom sessions by various criteria. Returns a list of matching sessions with basic info.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        gameId: z.number().optional().describe("Filter by game ID"),
        type: z
          .enum(["builder", "rulebook", "general", "support", "feedback", "modifier"])
          .optional()
          .describe("Filter by session type"),
        hasError: z
          .boolean()
          .optional()
          .describe("Filter to sessions with errors (true) or without (false)"),
        limit: z.number().optional().describe("Maximum results to return (default: 20)"),
        offset: z.number().optional().describe("Offset for pagination (default: 0)"),
      },
    },
    async ({ env, gameId, type, hasError, limit = 20, offset = 0 }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      let query = database
        .selectFrom("conversations")
        .leftJoin("games", "games.id", "conversations.gameId")
        .select([
          "conversations.publicId",
          "conversations.type",
          "conversations.status",
          "conversations.gameId",
          "conversations.metadata",
          "conversations.createdAt",
          "conversations.updatedAt",
          "games.title as gameTitle",
          "games.slug as gameSlug",
        ])
        .orderBy("conversations.updatedAt", "desc")
        .limit(limit)
        .offset(offset);

      if (gameId) {
        query = query.where("conversations.gameId", "=", gameId);
      }

      if (type) {
        query = query.where("conversations.type", "=", type);
      }

      const sessions = await query.execute();

      let filtered = sessions;
      if (hasError !== undefined) {
        filtered = sessions.filter((s) => {
          const meta = s.metadata as ConversationMetadata | null;
          const hasErr = !!meta?.lastError;
          return hasError ? hasErr : !hasErr;
        });
      }

      if (filtered.length === 0) {
        return textResponse(`No sessions found matching criteria in ${env}`);
      }

      const results = filtered.map((s) => {
        const meta = s.metadata as ConversationMetadata | null;
        return {
          id: s.publicId,
          type: s.type,
          status: s.status,
          gameId: s.gameId,
          gameTitle: s.gameTitle,
          gameSlug: s.gameSlug,
          hasError: !!meta?.lastError,
          errorMessage: meta?.lastError?.message || null,
          agentStatus: meta?.agentStatus || null,
          updatedAt: s.updatedAt,
          createdAt: s.createdAt,
        };
      });

      return textResponse(`Results from ${env}:\n\n${JSON.stringify(results, null, 2)}`);
    },
  );
}
