import * as fs from "node:fs";
import * as path from "node:path";
import { logger } from "@fifth-door/logger";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import * as lancedb from "@lancedb/lancedb";
import { computeApiHash } from "./source-hash";

const S3_BUCKET = "fifth-door-embeddings";

export const TABLE_NAME = "loom_search";

export interface LanceChunkRow {
  id: string;
  content: string;
  contextPrefix: string | null;
  file: string;
  fileHash: string | null;
  type: string;
  vector: number[];
  metaName: string | null;
  metaKind: string | null;
  metaSignature: string | null;
  metaDescription: string | null;
  metaLineStart: number | null;
  metaLineEnd: number | null;
  apiHash: string;
  contentHash: string;
}

export interface LanceSearchResult extends Omit<LanceChunkRow, "vector"> {
  _distance: number;
}

interface SearchOptions {
  limit?: number;
  type?: string;
  excludePatterns?: string[];
}

function getS3Uri(apiHash: string): string {
  return `s3://${S3_BUCKET}/loom-index-${apiHash}`;
}

export async function getLocalUri(): Promise<string> {
  const workspaceRoot = await findWorkspaceRoot();
  return path.join(workspaceRoot, "packages/loom/search-indexes/loom-index");
}

export function hasAwsCredentials(): boolean {
  return !!(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_REGION
  );
}

export async function connectToS3Index(apiHash: string): Promise<lancedb.Connection> {
  const uri = getS3Uri(apiHash);
  logger.debug("Connecting to LanceDB on S3", { uri, apiHash });

  return lancedb.connect(uri, {
    storageOptions: {
      region: process.env.AWS_REGION!,
    },
  });
}

export async function connectToLocalIndex(): Promise<lancedb.Connection> {
  const uri = await getLocalUri();
  logger.debug("Connecting to local LanceDB", { uri });
  return lancedb.connect(uri);
}

export async function localIndexExists(): Promise<boolean> {
  const uri = await getLocalUri();
  return fs.existsSync(path.join(uri, `${TABLE_NAME}.lance`));
}

export async function connectToIndex(): Promise<lancedb.Connection> {
  const apiHash = await computeApiHash();

  if (await localIndexExists()) {
    logger.warn("Using local LanceDB index");
    return connectToLocalIndex();
  }

  if (hasAwsCredentials()) {
    return connectToS3Index(apiHash);
  }

  return connectToLocalIndex();
}

export async function tableExists(
  connection: lancedb.Connection,
  tableName: string,
): Promise<boolean> {
  const tables = await connection.tableNames();
  return tables.includes(tableName);
}

export async function openTable(
  connection: lancedb.Connection,
  tableName: string,
): Promise<lancedb.Table> {
  return connection.openTable(tableName);
}

export async function searchIndex(
  connection: lancedb.Connection,
  queryVector: number[],
  options: SearchOptions,
): Promise<LanceSearchResult[]> {
  const { limit = 15, type, excludePatterns = [] } = options;

  const exists = await tableExists(connection, TABLE_NAME);
  if (!exists) {
    logger.warn("LanceDB table does not exist", { tableName: TABLE_NAME });
    return [];
  }

  const table = await openTable(connection, TABLE_NAME);

  let query = table
    .vectorSearch(queryVector)
    .distanceType("cosine")
    .limit(limit * 2);

  if (type) {
    query = query.where(`type = '${type}'`);
  }

  const results = await query.toArray();

  let filtered = results as unknown as LanceSearchResult[];

  if (excludePatterns.length > 0) {
    filtered = filtered.filter((r) => !excludePatterns.some((p) => r.file.includes(p)));
  }

  return filtered.slice(0, limit);
}

export async function createIndex(
  connection: lancedb.Connection,
  chunks: LanceChunkRow[],
  tableName: string,
): Promise<void> {
  if (chunks.length === 0) {
    logger.warn("No chunks provided to createIndex", { tableName });
    return;
  }

  const exists = await tableExists(connection, tableName);

  if (exists) {
    logger.info("Dropping existing LanceDB table", { tableName });
    await connection.dropTable(tableName);
  }

  logger.info("Creating LanceDB table", { tableName, chunkCount: chunks.length });

  await connection.createTable(tableName, chunks as unknown as Record<string, unknown>[], {
    mode: "overwrite",
  });

  const table = await openTable(connection, tableName);
  await table.createIndex("vector", {
    config: lancedb.Index.ivfPq({
      numPartitions: Math.min(256, Math.ceil(chunks.length / 50)),
      numSubVectors: 16,
    }),
  });

  logger.info("LanceDB index created successfully", { tableName });
}

interface IndexHashes {
  apiHash: string | null;
  contentHash: string | null;
}

export async function getIndexHashes(
  connection: lancedb.Connection,
  tableName: string,
): Promise<IndexHashes> {
  const exists = await tableExists(connection, tableName);
  if (!exists) {
    return { apiHash: null, contentHash: null };
  }

  const table = await openTable(connection, tableName);
  const results = await table.query().limit(1).toArray();

  if (results.length === 0) {
    return { apiHash: null, contentHash: null };
  }

  return {
    apiHash: results[0].apiHash ?? null,
    contentHash: results[0].contentHash ?? null,
  };
}

export async function getIndexedFiles(
  connection: lancedb.Connection,
  tableName: string,
): Promise<Set<string>> {
  const exists = await tableExists(connection, tableName);
  if (!exists) {
    return new Set();
  }

  const table = await openTable(connection, tableName);
  const results = await table.query().select(["file"]).toArray();

  const files = new Set<string>();
  for (const row of results) {
    files.add(row.file);
  }

  return files;
}

export async function downloadAllChunks(
  connection: lancedb.Connection,
  tableName: string,
): Promise<LanceChunkRow[]> {
  const exists = await tableExists(connection, tableName);
  if (!exists) {
    return [];
  }

  const table = await openTable(connection, tableName);
  const results = await table.query().toArray();

  return results.map((row) => ({
    ...row,
    vector: Array.from(row.vector as unknown as ArrayLike<number>),
  })) as unknown as LanceChunkRow[];
}
