import type { GameState } from "../GameState";
import type { ContentService, PlayerContentService } from "./ContentService";
import type { DateService } from "./DateService";
import type { EffectService } from "./EffectService";
import type { EmbeddingService } from "./EmbeddingService";
import type { EventService } from "./EventService";
import type { ImageService } from "./ImageService";
import type { LLMService } from "./LLMService";
import type { RandomService } from "./RandomService";
import type { TopicService } from "./TopicService";
import type { VotingService } from "./VotingService";
import type { WordService } from "./WordService";

/**
 * Service context passed to all phase methods.
 * Provides access to content, date, LLM, effects, events, and random.
 *
 * Part of the manifest-service pattern:
 * - Manifests (GameManifest): declare what the game needs
 * - Services (ServiceContext): resolve/execute those declarations at runtime
 *
 * @typeParam TState - The game state type
 */
export interface ServiceContext<TState extends GameState = GameState> {
  /** Content service for accessing game data (questions, cards, daily puzzles) */
  content: ContentService;

  /** Player content service for per-player data (stats, progress, preferences) */
  playerContent: PlayerContentService;

  /** Date service for current date (mockable for testing) */
  date: DateService;

  /** LLM service for AI-powered mechanics (resolves llm manifest) */
  llm: LLMService;

  /** Effect service (resolves effects manifest) */
  effects: EffectService<TState>;

  /** Event service for emitting sounds, logs, and custom events */
  events: EventService;

  /** Random service for deterministic/controllable randomness */
  random: RandomService;

  /** Word service for dictionary-based word operations */
  words: WordService;

  /** Topic service for LLM entropy injection */
  topics: TopicService;

  /** Embedding service for semantic similarity mechanics */
  embeddings: EmbeddingService;

  /** Image service for runtime photo fetching */
  images: ImageService;

  /** Voting service for cross-match polling mechanics */
  voting: VotingService;
}
