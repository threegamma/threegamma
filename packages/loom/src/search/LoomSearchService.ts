import { createEmbedding } from "@fifth-door/inference";
import { logger } from "@fifth-door/logger";
import type * as lancedb from "@lancedb/lancedb";
import type { ChunkMetadata, ScoredChunk, SearchOptions } from "./chunk";
import { connectToIndex, getIndexHashes, searchIndex, TABLE_NAME, tableExists } from "./lancedb";
import { RERANK_POOL_SIZE, rerankResults } from "./rerank";

const EMBEDDING_MODEL = "text-embedding-3-large";
const EMBEDDING_DIMENSIONS = 2000;

interface IndexHashes {
  apiHash: string | null;
  contentHash: string | null;
}

export class LoomSearchService {
  private connection: lancedb.Connection | null = null;
  private indexHashes: IndexHashes = { apiHash: null, contentHash: null };
  private connectPromise: Promise<void> | null = null;

  async connect(): Promise<void> {
    if (this.connection) {
      return;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = this.doConnect();
    return this.connectPromise;
  }

  private async doConnect(): Promise<void> {
    try {
      this.connection = await connectToIndex();
      this.indexHashes = await getIndexHashes(this.connection, TABLE_NAME);
      logger.debug("LanceDB connected", {
        apiHash: this.indexHashes.apiHash,
        contentHash: this.indexHashes.contentHash,
      });
    } catch (error) {
      logger.error("Failed to connect to LanceDB", { error });
      this.connection = null;
      this.indexHashes = { apiHash: null, contentHash: null };
    } finally {
      this.connectPromise = null;
    }
  }

  async search(query: string, options: SearchOptions = {}): Promise<ScoredChunk[]> {
    const { limit = 5, type, excludePatterns = [], rerank = true } = options;

    if (!this.connection) {
      await this.connect();
    }

    if (!this.connection) {
      logger.warn("Search attempted but LanceDB not connected");
      return [];
    }

    const exists = await tableExists(this.connection, TABLE_NAME);
    if (!exists) {
      logger.warn("Search attempted but index table does not exist", { tableName: TABLE_NAME });
      return [];
    }

    const embedding = await createEmbedding({
      input: query,
      model: EMBEDDING_MODEL,
      dimensions: EMBEDDING_DIMENSIONS,
    });
    const queryVector = embedding.data[0].embedding;

    const poolSize = rerank ? RERANK_POOL_SIZE : limit;
    const results = await searchIndex(this.connection, queryVector, {
      limit: poolSize,
      type,
      excludePatterns,
    });

    const scored: ScoredChunk[] = results.map((r) => {
      const metadata: ChunkMetadata | undefined = r.metaName
        ? {
            name: r.metaName,
            kind: r.metaKind as ChunkMetadata["kind"],
            signature: r.metaSignature || "",
            description: r.metaDescription ?? undefined,
            lineStart: r.metaLineStart || 0,
            lineEnd: r.metaLineEnd || 0,
          }
        : undefined;

      return {
        id: r.id,
        file: r.file,
        type: r.type as "sdk" | "games",
        content: r.content,
        contextPrefix: r.contextPrefix ?? undefined,
        score: 1 - r._distance,
        metadata,
      };
    });

    if (!rerank) {
      return scored.slice(0, limit);
    }

    const reranked = await rerankResults(query, scored);
    return reranked.slice(0, limit);
  }

  async isReady(): Promise<boolean> {
    if (!this.connection) {
      await this.connect();
    }

    if (!this.connection) {
      return false;
    }

    return tableExists(this.connection, TABLE_NAME);
  }

  getApiHash(): string | null {
    return this.indexHashes.apiHash;
  }

  getContentHash(): string | null {
    return this.indexHashes.contentHash;
  }

  getIndexHashes(): IndexHashes {
    return { ...this.indexHashes };
  }
}
