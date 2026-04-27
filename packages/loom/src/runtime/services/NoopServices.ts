import type { Effect } from "../../sdk/core/Effect";
import type { GameState } from "../../sdk/core/GameState";
import type { ServiceContext } from "../../sdk/core/services";
import { noopContent } from "./ContentServiceImpl";
import { noopDate } from "./DateServiceImpl";
import { createEffectService, createNoopEffectService } from "./EffectServiceImpl";
import { noopEmbeddings } from "./EmbeddingServiceImpl";
import { noopEvents } from "./EventServiceImpl";
import { noopImages } from "./ImageServiceImpl";
import { noopLLM } from "./LLMServiceImpl";
import { noopPlayerContent } from "./PlayerContentServiceImpl";
import { noopRandom } from "./RandomServiceImpl";
import { noopTopics } from "./TopicServiceImpl";
import { noopVoting } from "./VotingServiceImpl";
import { noopWords } from "./WordServiceImpl";

// Re-export individual noops for direct use
export { noopContent } from "./ContentServiceImpl";
export { noopDate } from "./DateServiceImpl";
export { createNoopEffectService } from "./EffectServiceImpl";
export { noopEmbeddings } from "./EmbeddingServiceImpl";
export { noopEvents } from "./EventServiceImpl";
export { noopImages } from "./ImageServiceImpl";
export { noopLLM } from "./LLMServiceImpl";
export { noopPlayerContent } from "./PlayerContentServiceImpl";
export { noopRandom } from "./RandomServiceImpl";
export { noopTopics } from "./TopicServiceImpl";
export { noopVoting } from "./VotingServiceImpl";
export { noopWords } from "./WordServiceImpl";

/**
 * Create a no-op service context for local testing.
 * Games that don't use content or LLM can run with this context.
 *
 * @param effects - Optional effects manifest to include
 * @returns ServiceContext with no-op services
 */
export function createNoopServices<TState extends GameState>(
  effects?: Record<string, Effect<TState>>,
): ServiceContext<TState> {
  return {
    content: noopContent,
    playerContent: noopPlayerContent,
    date: noopDate,
    llm: noopLLM,
    effects: effects ? createEffectService(effects) : createNoopEffectService<TState>(),
    events: noopEvents,
    random: noopRandom,
    words: noopWords,
    topics: noopTopics,
    embeddings: noopEmbeddings,
    images: noopImages,
    voting: noopVoting,
  };
}
