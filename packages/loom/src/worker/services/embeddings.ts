import type { EmbeddingService } from "../../sdk/core/services/EmbeddingService";
import type { MethodRegistry } from "./types";

export const embeddingsMethods: MethodRegistry<EmbeddingService> = {
  similarity: (args, svc) => svc.similarity(args[0] as string, args[1] as string),
  mostSimilar: (args, svc) => svc.mostSimilar(args[0] as string, args[1] as string[]),
  rankBySimilarity: (args, svc) => svc.rankBySimilarity(args[0] as string, args[1] as string[]),
};
