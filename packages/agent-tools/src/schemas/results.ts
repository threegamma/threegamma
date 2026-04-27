import type { z } from "zod";
import {
  getGameContentResultDataSchema,
  getPlayerContentResultDataSchema,
  listGameContentResultDataSchema,
  listPlayerContentResultDataSchema,
  upsertGameContentResultDataSchema,
  upsertPlayerContentResultDataSchema,
} from "./content";
import { generateAssetResultDataSchema, generateAssetSetResultDataSchema } from "./creative";
import {
  bashResultDataSchema,
  deleteFileResultDataSchema,
  grepResultDataSchema,
  listFilesResultDataSchema,
  readFileResultDataSchema,
  writeFileResultDataSchema,
} from "./files";
import {
  getHistoryResultDataSchema,
  markBuiltResultDataSchema,
  observeGameResultDataSchema,
  queueRandomResultDataSchema,
  rewindToTurnResultDataSchema,
  setGameStateResultDataSchema,
  snapshotResultDataSchema,
  startBuildingResultDataSchema,
  startTestGameResultDataSchema,
  takeActionResultDataSchema,
} from "./game";
import { searchResultDataSchema } from "./search";

const TOOL_RESULT_DATA_SCHEMAS = {
  startTestGame: startTestGameResultDataSchema,
  observeGame: observeGameResultDataSchema,
  takeAction: takeActionResultDataSchema,
  getHistory: getHistoryResultDataSchema,
  rewindToTurn: rewindToTurnResultDataSchema,
  setGameState: setGameStateResultDataSchema,
  queueRandom: queueRandomResultDataSchema,
  startBuilding: startBuildingResultDataSchema,
  markBuilt: markBuiltResultDataSchema,
  snapshot: snapshotResultDataSchema,
  listFiles: listFilesResultDataSchema,
  readFile: readFileResultDataSchema,
  writeFile: writeFileResultDataSchema,
  deleteFile: deleteFileResultDataSchema,
  bash: bashResultDataSchema,
  grep: grepResultDataSchema,
  search: searchResultDataSchema,
  listGameContent: listGameContentResultDataSchema,
  getGameContent: getGameContentResultDataSchema,
  upsertGameContent: upsertGameContentResultDataSchema,
  listPlayerContent: listPlayerContentResultDataSchema,
  getPlayerContent: getPlayerContentResultDataSchema,
  upsertPlayerContent: upsertPlayerContentResultDataSchema,
  generateAsset: generateAssetResultDataSchema,
  generateAssetSet: generateAssetSetResultDataSchema,
} as const;

type ToolResultDataSchemas = typeof TOOL_RESULT_DATA_SCHEMAS;

export type ToolWithResultData = keyof ToolResultDataSchemas;

/**
 * Parse the `data` field from a serialized ToolResult for a specific tool.
 * Returns the typed result data, or null if the result is missing or doesn't match.
 */
export function parseToolResultData<T extends ToolWithResultData>(
  toolName: T,
  result: Record<string, unknown> | null | undefined,
): z.infer<ToolResultDataSchemas[T]> | null {
  if (!result) return null;
  const data = result.data;
  if (data === undefined || data === null) return null;
  const schema = TOOL_RESULT_DATA_SCHEMAS[toolName];
  const parsed = schema.safeParse(data);
  return parsed.success ? (parsed.data as z.infer<ToolResultDataSchemas[T]>) : null;
}
