import * as crypto from "node:crypto";
import type { Dirent } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { createEmbedding } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import * as lancedb from "@lancedb/lancedb";
import { getExcludedGameSlugs } from "../compiler/ExampleGames";
import { type Chunk, type ChunkType, chunkMarkdown, chunkTypeScript } from "./chunk";
import {
  connectToLocalIndex,
  connectToS3Index,
  createIndex,
  downloadAllChunks,
  getIndexedFiles,
  hasAwsCredentials,
  type LanceChunkRow,
  TABLE_NAME,
  tableExists,
} from "./lancedb";
import { analyzePatterns } from "./patterns";
import { computeSourceHashes } from "./source-hash";

interface FileWithHash {
  absolutePath: string;
  relativePath: string;
  hash: string;
  content: string;
}

const EMBEDDING_MODEL = "text-embedding-3-large";
const EMBEDDING_DIMENSIONS = 2000;
const BATCH_SIZE = 20;

const S3_BUCKET = "fifth-door-embeddings";

const EXCLUDED_FILES = new Set(["CLAUDE.md", "simulation-harness.ts"]);

export class LoomSearchIndexBuilder {
  private building = false;

  isBuilding(): boolean {
    return this.building;
  }

  async build(additionalExcludes: string[] = []): Promise<void> {
    if (this.building) {
      logger.info("Index build already in progress, skipping");
      return;
    }

    this.building = true;

    try {
      const { apiHash, contentHash } = await computeSourceHashes();
      logger.info("Starting search index build", { apiHash, contentHash });

      const chunks = await this.collectAllChunks(apiHash, contentHash, additionalExcludes);

      const connection = await connectToLocalIndex();
      await createIndex(connection, chunks, TABLE_NAME);

      logger.info("Search index build complete", {
        chunks: chunks.length,
        apiHash,
        contentHash,
      });
    } catch (error) {
      logger.error("Search index build failed", { error });
      throw error;
    } finally {
      this.building = false;
    }
  }

  async uploadToS3(additionalExcludes: string[] = []): Promise<void> {
    if (this.building) {
      logger.info("Index build already in progress, skipping upload");
      return;
    }

    this.building = true;

    try {
      const { apiHash, contentHash } = await computeSourceHashes();
      logger.info("Starting S3 search index build", { apiHash, contentHash });

      const chunks = await this.collectAllChunks(apiHash, contentHash, additionalExcludes);

      const s3Uri = `s3://${S3_BUCKET}/loom-index-${apiHash}`;
      logger.info("Connecting to S3 LanceDB", { uri: s3Uri, apiHash });

      const connection = await lancedb.connect(s3Uri, {
        storageOptions: {
          region: process.env.AWS_REGION!,
        },
      });

      await createIndex(connection, chunks, TABLE_NAME);

      logger.info("S3 search index upload complete", {
        chunks: chunks.length,
        apiHash,
        contentHash,
        uri: s3Uri,
      });
    } catch (error) {
      logger.error("S3 search index upload failed", { error });
      throw error;
    } finally {
      this.building = false;
    }
  }

  async buildIncremental(): Promise<void> {
    if (this.building) {
      logger.info("Index build already in progress, skipping");
      return;
    }

    if (!hasAwsCredentials()) {
      throw new Error("AWS credentials required for incremental build (need to download from S3)");
    }

    this.building = true;

    try {
      const { apiHash, contentHash } = await computeSourceHashes();
      logger.info("Starting incremental search index build", { apiHash, contentHash });

      const s3Connection = await connectToS3Index(apiHash);

      if (!(await tableExists(s3Connection, TABLE_NAME))) {
        logger.info("No S3 index found for API version, falling back to full local build", {
          apiHash,
        });
        this.building = false;
        return this.build();
      }

      const existingFiles = await getIndexedFiles(s3Connection, TABLE_NAME);
      logger.info("Found existing files in S3 index", { count: existingFiles.size });

      const workspaceRoot = await findWorkspaceRoot();
      const loomRoot = path.join(workspaceRoot, "packages/loom");
      const packagesRoot = path.join(workspaceRoot, "packages");

      const excludedGames = getExcludedGameSlugs();
      const localGameFiles = await this.getFilesWithHashes(
        path.join(loomRoot, "src/games"),
        [".ts", ".tsx"],
        packagesRoot,
        excludedGames,
      );

      const newFiles = localGameFiles.filter((f) => !existingFiles.has(f.relativePath));

      if (newFiles.length === 0) {
        logger.info("No new files to embed, copying S3 index to local");
        const s3Chunks = await downloadAllChunks(s3Connection, TABLE_NAME);
        const localConnection = await connectToLocalIndex();
        await createIndex(localConnection, s3Chunks, TABLE_NAME);
        return;
      }

      logger.info("Found new local files to embed", { count: newFiles.length });

      const newChunks: LanceChunkRow[] = [];

      for (const file of newFiles) {
        const embedded = await this.embedFiles([file], apiHash, contentHash, "games");
        newChunks.push(...embedded);
      }

      const s3Chunks = await downloadAllChunks(s3Connection, TABLE_NAME);
      logger.info("Downloaded existing chunks from S3", { chunks: s3Chunks.length });

      const mergedChunks = [...s3Chunks, ...newChunks];

      const localConnection = await connectToLocalIndex();
      await createIndex(localConnection, mergedChunks, TABLE_NAME);

      logger.info("Incremental search index build complete", {
        existingChunks: s3Chunks.length,
        newChunks: newChunks.length,
        totalChunks: mergedChunks.length,
        apiHash,
      });
    } catch (error) {
      logger.error("Incremental search index build failed", { error });
      throw error;
    } finally {
      this.building = false;
    }
  }

  private async collectAllChunks(
    apiHash: string,
    contentHash: string,
    additionalExcludes: string[] = [],
  ): Promise<LanceChunkRow[]> {
    const workspaceRoot = await findWorkspaceRoot();
    const loomRoot = path.join(workspaceRoot, "packages/loom");
    const loomClientRoot = path.join(workspaceRoot, "packages/loom-client");
    const loomSrcDir = path.join(loomRoot, "src");

    // Use packages/ as srcRoot so relative paths match sandbox layout:
    // - SDK files: loom/src/sdk/...
    // - Game files: loom/src/games/...
    // - Client files: loom-client/src/...
    const packagesRoot = path.join(workspaceRoot, "packages");

    const excludedGames = [...getExcludedGameSlugs(), ...additionalExcludes];

    // Server-side SDK (core)
    const sdkFiles = await this.getFilesWithHashes(
      path.join(loomRoot, "src/sdk"),
      [".ts", ".md"],
      packagesRoot,
      [],
    );

    // Client-side SDK (react)
    const clientSdkFiles = await this.getFilesWithHashes(
      path.join(loomClientRoot, "src"),
      [".ts", ".tsx", ".md"],
      packagesRoot,
      [],
    );

    const gameFiles = await this.getFilesWithHashes(
      path.join(loomRoot, "src/games"),
      [".ts", ".tsx", ".md"],
      packagesRoot,
      excludedGames,
    );

    const { searchChunks: patternChunks } = analyzePatterns(loomSrcDir);

    logger.info("Collected files for search index", {
      sdkFiles: sdkFiles.length,
      clientSdkFiles: clientSdkFiles.length,
      gameFiles: gameFiles.length,
      patternChunks: patternChunks.length,
    });

    const sdkChunks = await this.embedFiles(sdkFiles, apiHash, contentHash, "sdk");
    const clientSdkChunks = await this.embedFiles(clientSdkFiles, apiHash, contentHash, "sdk");
    const gameChunks = await this.embedFiles(gameFiles, apiHash, contentHash, "games");

    const allChunks = [...sdkChunks, ...clientSdkChunks, ...gameChunks];

    if (patternChunks.length > 0) {
      const patternLanceChunks = await this.embedChunks(patternChunks, apiHash, contentHash);
      allChunks.push(...patternLanceChunks);
    }

    return allChunks;
  }

  private async embedChunks(
    chunks: Chunk[],
    apiHash: string,
    contentHash: string,
  ): Promise<LanceChunkRow[]> {
    const lanceChunks: LanceChunkRow[] = [];

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      const texts = batch.map((c) => this.getEmbeddingText(c));

      const response = await createEmbedding({
        input: texts,
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
      });

      for (let j = 0; j < batch.length; j++) {
        const chunk = batch[j];
        lanceChunks.push({
          id: chunk.id,
          content: chunk.content,
          contextPrefix: chunk.contextPrefix ?? null,
          file: chunk.file,
          fileHash: null,
          type: chunk.type,
          vector: response.data[j].embedding,
          metaName: chunk.metadata?.name ?? null,
          metaKind: chunk.metadata?.kind ?? null,
          metaSignature: chunk.metadata?.signature ?? null,
          metaDescription: chunk.metadata?.description ?? null,
          metaLineStart: chunk.metadata?.lineStart ?? null,
          metaLineEnd: chunk.metadata?.lineEnd ?? null,
          apiHash,
          contentHash,
        });
      }
    }

    logger.info(`Embedded ${lanceChunks.length} pattern search entries`);
    return lanceChunks;
  }

  private async embedFiles(
    files: FileWithHash[],
    apiHash: string,
    contentHash: string,
    chunkType: ChunkType,
  ): Promise<LanceChunkRow[]> {
    const chunksToProcess: Array<Chunk & { fileHash: string }> = [];

    for (const file of files) {
      let chunks: Chunk[];

      if (file.absolutePath.endsWith(".md")) {
        chunks = chunkMarkdown(file.content, file.relativePath);
      } else {
        chunks = chunkTypeScript(file.content, file.relativePath, chunkType);
      }

      for (const chunk of chunks) {
        chunksToProcess.push({ ...chunk, fileHash: file.hash });
      }
    }

    const lanceChunks: LanceChunkRow[] = [];

    for (let i = 0; i < chunksToProcess.length; i += BATCH_SIZE) {
      const batch = chunksToProcess.slice(i, i + BATCH_SIZE);
      const texts = batch.map((c) => this.getEmbeddingText(c));

      const response = await createEmbedding({
        input: texts,
        model: EMBEDDING_MODEL,
        dimensions: EMBEDDING_DIMENSIONS,
      });

      for (let j = 0; j < batch.length; j++) {
        const chunk = batch[j];
        lanceChunks.push({
          id: chunk.id,
          content: chunk.content,
          contextPrefix: chunk.contextPrefix ?? null,
          file: chunk.file,
          fileHash: chunk.fileHash,
          type: chunk.type,
          vector: response.data[j].embedding,
          metaName: chunk.metadata?.name ?? null,
          metaKind: chunk.metadata?.kind ?? null,
          metaSignature: chunk.metadata?.signature ?? null,
          metaDescription: chunk.metadata?.description ?? null,
          metaLineStart: chunk.metadata?.lineStart ?? null,
          metaLineEnd: chunk.metadata?.lineEnd ?? null,
          apiHash,
          contentHash,
        });
      }

      logger.info(
        `Embedded ${Math.min(i + BATCH_SIZE, chunksToProcess.length)}/${chunksToProcess.length} chunks`,
      );
    }

    return lanceChunks;
  }

  private getEmbeddingText(chunk: Chunk): string {
    const parts: string[] = [chunk.file];
    if (chunk.metadata) {
      parts.push(`${chunk.metadata.kind} ${chunk.metadata.name}`);
      if (chunk.metadata.description) {
        parts.push(chunk.metadata.description);
      }
    }
    return `${parts.join(" | ")}\n\n${chunk.content}`;
  }

  private async getFilesWithHashes(
    dir: string,
    extensions: string[],
    srcRoot: string,
    excludeDirs: string[] = [],
  ): Promise<FileWithHash[]> {
    const absolutePaths = await this.getFilesRecursively(dir, extensions, excludeDirs);
    const result: FileWithHash[] = [];

    for (const absolutePath of absolutePaths) {
      const content = await fs.readFile(absolutePath, "utf-8");
      const hash = crypto.createHash("sha256").update(content).digest("hex");
      const relativePath = path.relative(srcRoot, absolutePath);

      result.push({ absolutePath, relativePath, hash, content });
    }

    return result;
  }

  private async getFilesRecursively(
    dir: string,
    extensions: string[],
    excludeDirs: string[] = [],
  ): Promise<string[]> {
    let entries: Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return [];
    }

    const files: string[] = [];

    for (const entry of entries) {
      const entryName = entry.name;
      const fullPath = path.join(dir, entryName);

      if (entry.isDirectory()) {
        if (entryName === "node_modules" || entryName === "dist") continue;
        if (excludeDirs.includes(entryName)) continue;
        files.push(...(await this.getFilesRecursively(fullPath, extensions, excludeDirs)));
      } else if (extensions.some((ext) => entryName.endsWith(ext))) {
        if (EXCLUDED_FILES.has(entryName)) continue;
        files.push(fullPath);
      }
    }

    return files;
  }
}
