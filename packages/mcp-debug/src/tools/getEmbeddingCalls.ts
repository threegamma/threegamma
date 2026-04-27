import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

export function registerGetEmbeddingCalls(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_embedding_calls",
    {
      description:
        "Get embedding service calls for a match or game. Returns the operation, query, candidates, result scores, and latency for each call. Useful for debugging semantic similarity mechanics (mostSimilar thresholds, rankBySimilarity ordering, etc.).",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        matchId: z.number().optional().describe("Filter by match ID"),
        gameId: z.number().optional().describe("Filter by game ID"),
        operation: z
          .enum(["similarity", "mostSimilar", "rankBySimilarity"])
          .optional()
          .describe("Filter by operation type"),
        success: z.boolean().optional().describe("Filter by success/failure"),
        limit: z.number().min(1).max(200).optional().describe("Max number of results (default 50)"),
      },
    },
    async ({ env, matchId, gameId, operation, success, limit = 50 }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      if (!matchId && !gameId) {
        return textResponse("Must provide at least one of: matchId, gameId");
      }

      let query = database
        .selectFrom("loomEmbeddingCalls")
        .selectAll()
        .orderBy("createdAt", "desc")
        .limit(limit);

      if (matchId !== undefined) {
        query = query.where("matchId", "=", matchId);
      }
      if (gameId !== undefined) {
        query = query.where("gameId", "=", gameId);
      }
      if (operation !== undefined) {
        query = query.where("operation", "=", operation);
      }
      if (success !== undefined) {
        query = query.where("success", "=", success);
      }

      const calls = await query.execute();

      const result = {
        environment: env,
        filters: {
          matchId: matchId ?? null,
          gameId: gameId ?? null,
          operation: operation ?? null,
          success: success ?? null,
        },
        callCount: calls.length,
        calls: calls.map((c) => ({
          id: c.id,
          matchId: c.matchId,
          gameId: c.gameId,
          operation: c.operation,
          query: c.query,
          candidates: c.candidates,
          result: c.result,
          latencyMs: c.latencyMs,
          success: c.success,
          error: c.error,
          createdAt: c.createdAt,
        })),
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
