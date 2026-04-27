import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager } from "../index.js";
import { getDatabase, isErrorResponse, resolveSessionId, textResponse } from "./shared.js";

interface LoomMessageRow {
  id: number;
  sessionId: number;
  role: string;
  content: string;
  toolName: string | null;
  toolInput: unknown;
  toolOutput: unknown;
  userMessage: string | null;
  metadata: unknown;
  createdAt: Date;
}

function getToolMessage(toolOutput: unknown): string | null {
  if (toolOutput && typeof toolOutput === "object" && "message" in toolOutput) {
    return (toolOutput as { message: string }).message;
  }
  return null;
}

function formatMessage(msg: LoomMessageRow, compact: boolean): string {
  const timestamp = msg.createdAt.toISOString();
  const lines: string[] = [];

  if (msg.role === "user") {
    lines.push(`[${timestamp}] USER (msg #${msg.id}):`);
    lines.push(msg.content);
  } else if (msg.role === "assistant") {
    lines.push(`[${timestamp}] ASSISTANT (msg #${msg.id}):`);
    if (msg.content) {
      lines.push(msg.content);
    }
  } else if (msg.role === "tool") {
    if (compact) {
      const summary = getToolMessage(msg.toolOutput) ?? "done";
      lines.push(`[${timestamp}] TOOL (msg #${msg.id}): ${msg.toolName || "unknown"} → ${summary}`);
    } else {
      lines.push(`[${timestamp}] TOOL CALL (msg #${msg.id}): ${msg.toolName || "unknown"}`);
      if (msg.toolInput) {
        lines.push(`Input: ${JSON.stringify(msg.toolInput, null, 2)}`);
      }
      if (msg.userMessage) {
        lines.push(`User-facing message: ${msg.userMessage}`);
      }
      if (msg.toolOutput) {
        const output =
          typeof msg.toolOutput === "string"
            ? msg.toolOutput
            : JSON.stringify(msg.toolOutput, null, 2);
        lines.push(`Output: ${output}`);
      }
    }
  } else {
    lines.push(`[${timestamp}] ${msg.role.toUpperCase()} (msg #${msg.id}):`);
    lines.push(msg.content);
  }

  return lines.join("\n");
}

export function registerGetSessionMessages(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_session_messages",
    {
      description:
        "Get the full message history for a Loom session, formatted as a readable conversation. Includes user messages, assistant responses, and tool calls.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        sessionId: z.string().describe("The session public ID"),
        limit: z
          .number()
          .optional()
          .describe("Maximum number of messages to return (default: all)"),
        startFromId: z
          .number()
          .optional()
          .describe("Only return messages with ID greater than this (for pagination)"),
        toolName: z
          .string()
          .optional()
          .describe("Filter to only tool call messages with this tool name (e.g. 'submitInput')"),
        role: z
          .enum(["user", "assistant", "tool"])
          .optional()
          .describe(
            "Filter by message role. 'user' = user messages, 'assistant' = agent commentary, 'tool' = tool calls with input/output",
          ),
        messageIds: z
          .array(z.number())
          .optional()
          .describe("Fetch specific messages by ID. Ignores other filters when provided."),
        compact: z
          .boolean()
          .optional()
          .describe(
            "When true, tool calls are collapsed to one-liner summaries (tool name + result message). User and assistant messages are unchanged. Good for scanning the full session flow before drilling into specific messages.",
          ),
      },
    },
    async ({ env, sessionId, limit, startFromId, toolName, role, messageIds, compact }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      const resolved = await resolveSessionId(database, sessionId, env);
      if (isErrorResponse(resolved)) return resolved;

      let query = database
        .selectFrom("loomMessages")
        .selectAll()
        .where("sessionId", "=", resolved.id)
        .orderBy("id", "asc");

      if (messageIds && messageIds.length > 0) {
        query = query.where("id", "in", messageIds);
      } else {
        if (startFromId) {
          query = query.where("id", ">", startFromId);
        }

        if (role) {
          query = query.where("role", "=", role);
        }

        if (toolName) {
          query = query.where("toolName", "=", toolName);
        }

        if (limit) {
          query = query.limit(limit);
        }
      }

      const messages = await query.execute();

      if (messages.length === 0) {
        return textResponse(`No messages found for session ${sessionId} in ${env}`);
      }

      const useCompact = compact ?? false;
      const formatted = messages
        .map((msg) => formatMessage(msg as LoomMessageRow, useCompact))
        .join("\n\n---\n\n");

      const header = `Session ${sessionId} (${env}) - ${messages.length} messages\n${"=".repeat(50)}\n\n`;

      return textResponse(header + formatted);
    },
  );
}
