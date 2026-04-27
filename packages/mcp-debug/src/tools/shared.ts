import type { KyselyDatabase } from "@fifth-door/db";
import type { DatabaseManager, Environment } from "../index.js";

/** MCP tool response content with index signature for SDK compatibility */
export type ContentItem =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

export interface ToolResponse {
  [key: string]: unknown;
  content: ContentItem[];
}

/** Create a text response for MCP tools */
export function textResponse(text: string): ToolResponse {
  return { content: [{ type: "text", text }] };
}

/** Check if result is a ToolResponse (error case) */
export function isErrorResponse(result: unknown): result is ToolResponse {
  return (
    typeof result === "object" &&
    result !== null &&
    "content" in result &&
    Array.isArray((result as ToolResponse).content)
  );
}

/** Get database with error handling, returns ToolResponse on failure */
export function getDatabase(
  dbManager: DatabaseManager,
  env: string,
): KyselyDatabase | ToolResponse {
  try {
    return dbManager.getDatabase(env as Environment);
  } catch (error) {
    return textResponse((error as Error).message);
  }
}

/** Resolve a session publicId to its internal numeric ID */
export async function resolveSessionId(
  database: KyselyDatabase,
  sessionId: string,
  env: string,
): Promise<{ id: number; gameId: number | null } | ToolResponse> {
  const conversation = await database
    .selectFrom("conversations")
    .select(["id", "gameId"])
    .where("publicId", "=", sessionId)
    .executeTakeFirst();

  if (!conversation) {
    return textResponse(`Session ${sessionId} not found in ${env}`);
  }
  return conversation;
}

/** Parameters for resolving game version */
export interface ResolveVersionParams {
  sessionId?: string;
  gameId?: number;
  versionId?: number;
  version?: number;
}

/** Resolved version info */
export interface ResolvedVersion {
  versionId: number;
  gameId: number;
  version: number;
  files: Record<string, string>;
  spec: string | null;
}

/** Resolve sessionId/gameId/versionId to version info with files */
export async function resolveGameVersion(
  database: KyselyDatabase,
  params: ResolveVersionParams,
  env: string,
): Promise<ResolvedVersion | ToolResponse> {
  let { sessionId, gameId, versionId: targetVersionId, version } = params;

  // Resolve session → game
  if (!targetVersionId && sessionId) {
    const result = await resolveSessionId(database, sessionId, env);
    if (isErrorResponse(result)) return result;

    if (!result.gameId) {
      return textResponse(`Session ${sessionId} is not linked to a game in ${env}`);
    }
    gameId = result.gameId;
  }

  // Resolve game → version
  if (!targetVersionId && gameId) {
    let query = database
      .selectFrom("gameVersions")
      .select("id")
      .where("gameId", "=", gameId)
      .where("engine", "=", "loom");

    if (version) {
      query = query.where("version", "=", version);
    } else {
      query = query.orderBy("version", "desc").limit(1);
    }

    const gameVersion = await query.executeTakeFirst();

    if (!gameVersion) {
      if (version) {
        return textResponse(`Version ${version} not found for game ${gameId} in ${env}`);
      }
      return textResponse(`No Loom versions found for game ${gameId} in ${env}`);
    }
    targetVersionId = gameVersion.id;
  }

  if (!targetVersionId) {
    return textResponse("Must provide one of: versionId, sessionId, or gameId");
  }

  // Fetch version row
  const versionRow = await database
    .selectFrom("gameVersions")
    .select(["id", "gameId", "version", "engine", "files", "spec"])
    .where("id", "=", targetVersionId)
    .executeTakeFirst();

  if (!versionRow) {
    return textResponse(`Version ${targetVersionId} not found in ${env}`);
  }

  if (versionRow.engine !== "loom") {
    return textResponse(
      `Version ${targetVersionId} is not a Loom game (engine: ${versionRow.engine})`,
    );
  }

  const files = versionRow.files as Record<string, string> | null;
  if (!files || Object.keys(files).length === 0) {
    return textResponse(`No files found for version ${targetVersionId} in ${env}`);
  }

  return {
    versionId: versionRow.id,
    gameId: versionRow.gameId,
    version: versionRow.version,
    files,
    spec: (versionRow.spec as string) ?? null,
  };
}

/** Find the spec for a game. Currently specs are only on the initial version (v1). */
export async function resolveGameSpec(
  database: KyselyDatabase,
  gameId: number,
): Promise<string | null> {
  const row = await database
    .selectFrom("gameVersions")
    .select("spec")
    .where("gameId", "=", gameId)
    .where("spec", "is not", null)
    .orderBy("version", "asc")
    .limit(1)
    .executeTakeFirst();
  return (row?.spec as string) ?? null;
}
