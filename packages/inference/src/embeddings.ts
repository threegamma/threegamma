import { openrouter } from "./clients";
import { MODELS } from "./models";
import type { EmbeddingParams, EmbeddingResponse } from "./types";

// Create embeddings using OpenAI API via OpenRouter
export async function createEmbedding(params: EmbeddingParams): Promise<EmbeddingResponse> {
  const { input, model = MODELS.TEXT_EMBEDDING_3_SMALL, dimensions } = params;

  const response = await openrouter.embeddings.create({
    model,
    input,
    dimensions,
  });

  return {
    data: response.data.map((item, index) => ({
      embedding: item.embedding,
      index,
    })),
    usage: response.usage
      ? {
          promptTokens: response.usage.prompt_tokens || 0,
          totalTokens: response.usage.total_tokens || 0,
        }
      : undefined,
  };
}

// Calculate cosine similarity between two vectors
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error("Vectors must have the same length");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) return 0;

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Calculate semantic similarity between two texts using embeddings
export async function calculateSemanticSimilarity(text1: string, text2: string): Promise<number> {
  if (!text1 || !text2) return 0;

  try {
    const [embedding1, embedding2] = await Promise.all([
      createEmbedding({ input: text1 }),
      createEmbedding({ input: text2 }),
    ]);

    return cosineSimilarity(embedding1.data[0].embedding, embedding2.data[0].embedding);
  } catch (error) {
    throw new Error(
      `Failed to calculate semantic similarity: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
