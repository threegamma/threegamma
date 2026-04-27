import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, textResponse } from "./shared.js";

export function registerGetLlmCalls(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_llm_calls",
    {
      description:
        "Get LLM-as-mechanic calls for a match or game. Returns the full prompt, response, latency, and context for each call. Useful for debugging LLM judge mechanics, semantic similarity checks, etc.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        matchId: z.number().optional().describe("Filter by match ID"),
        gameId: z.number().optional().describe("Filter by game ID"),
        callId: z
          .string()
          .optional()
          .describe("Filter by call ID (e.g. 'checkSimilarity', 'judgeAnswer')"),
        success: z.boolean().optional().describe("Filter by success/failure"),
        limit: z.number().min(1).max(200).optional().describe("Max number of results (default 50)"),
      },
    },
    async ({ env, matchId, gameId, callId, success, limit = 50 }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      if (!matchId && !gameId) {
        return textResponse("Must provide at least one of: matchId, gameId");
      }

      let query = database
        .selectFrom("loomLlmCalls")
        .selectAll()
        .orderBy("createdAt", "desc")
        .limit(limit);

      if (matchId !== undefined) {
        query = query.where("matchId", "=", matchId);
      }
      if (gameId !== undefined) {
        query = query.where("gameId", "=", gameId);
      }
      if (callId !== undefined) {
        query = query.where("callId", "=", callId);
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
          callId: callId ?? null,
          success: success ?? null,
        },
        callCount: calls.length,
        calls: calls.map((c) => ({
          id: c.id,
          matchId: c.matchId,
          gameId: c.gameId,
          callId: c.callId,
          tier: c.tier,
          prompt: c.prompt,
          response: c.response,
          latencyMs: c.latencyMs,
          success: c.success,
          error: c.error,
          context: c.context,
          createdAt: c.createdAt,
        })),
      };

      return textResponse(JSON.stringify(result, null, 2));
    },
  );
}
