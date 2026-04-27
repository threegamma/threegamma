import type { GameEvent } from "@fifth-door/loom-events";
import type { GameState } from "./GameState";

/**
 * A content item returned by list().
 */
export interface ContentItem<T = unknown> {
  key: string | null;
  value: T;
}

/**
 * Content service for reading and writing persistent game-level data.
 */
export interface ContentService {
  get<T = unknown>(contentType: string, key?: string): Promise<T | null>;
  require<T = unknown>(contentType: string, key?: string): Promise<T>;
  set<T>(contentType: string, data: T): Promise<void>;
  setKeyed<T>(contentType: string, key: string, data: T): Promise<void>;
  list<T = unknown>(contentType: string): Promise<ContentItem<T>[]>;
  delete(contentType: string, key?: string): Promise<boolean>;
}

/**
 * Player content service for per-player persistent data.
 */
export interface PlayerContentService {
  get<T = unknown>(contentType: string, key?: string): Promise<T | null>;
  set<T>(contentType: string, data: T): Promise<void>;
  setKeyed<T>(contentType: string, key: string, data: T): Promise<void>;
  list<T = unknown>(contentType: string): Promise<ContentItem<T>[]>;
  delete(contentType: string, key?: string): Promise<boolean>;
}

/**
 * Date service for current date.
 */
export interface DateService {
  today(): Promise<string>;
  now(): Promise<number>;
}

/**
 * LLM service for AI-powered mechanics.
 */
export interface LLMService {
  call<T = unknown>(callId: string, context: Record<string, unknown>): Promise<T>;
}

/**
 * Result from an embedding similarity operation.
 */
export interface SimilarityResult {
  text: string;
  score: number;
}

/**
 * Embedding service for semantic similarity mechanics.
 */
export interface EmbeddingService {
  similarity(a: string, b: string): Promise<number>;
  mostSimilar(query: string, candidates: string[]): Promise<SimilarityResult | null>;
  rankBySimilarity(query: string, candidates: string[]): Promise<SimilarityResult[]>;
}

/**
 * Effect service for reusable state transformations.
 */
export interface EffectService<TState extends GameState> {
  execute(effectId: string, state: TState, context: Record<string, unknown>): Promise<TState>;
  list(): Promise<Array<{ id: string; description?: string }>>;
  get(effectId: string): Promise<{ message?: string } | null>;
}

/**
 * Item with weight for weighted random selection.
 */
export interface WeightedItem<T> {
  item: T;
  weight: number;
}

/**
 * Random service for deterministic/controllable randomness.
 */
export interface RandomService {
  randomInt(min: number, max: number): Promise<number>;
  randomChoice<T>(array: T[]): Promise<T>;
  weightedChoice<T>(items: WeightedItem<T>[]): Promise<T>;
  coinFlip(): Promise<boolean>;
  shuffle<T>(array: T[]): Promise<T[]>;
}

/**
 * Word service for dictionary-based word operations.
 */
export interface WordService {
  isValidWord(word: string): Promise<boolean>;
  getRandomWord(options?: Record<string, unknown>): Promise<string>;
  getRandomWords(count: number, options?: Record<string, unknown>): Promise<string[]>;
  getWordsByPattern(pattern: string, limit?: number): Promise<string[]>;
  getAnagrams(letters: string, options?: Record<string, unknown>): Promise<string[]>;
  getWordFrequency(word: string): Promise<string | undefined>;
}

/**
 * Topic from the topic service.
 */
export interface Topic {
  id: string;
  label: string;
  category: string;
}

/**
 * Topic service for LLM entropy injection.
 */
export interface TopicService {
  getRandomTopics(count: number, options?: Record<string, unknown>): Promise<Topic[]>;
  getTopicsByCategory(category: string, count?: number): Promise<Topic[]>;
  getCategories(): Promise<string[]>;
}

/**
 * Options for photo retrieval.
 */
export interface PhotoOptions {
  seed?: string;
  width?: number;
  height?: number;
  grayscale?: boolean;
  blur?: number;
}

/**
 * Image service for runtime photo fetching.
 */
export interface ImageService {
  getPhoto(options?: PhotoOptions): Promise<string>;
}

/**
 * Event service for emitting game events during phase execution.
 */
export interface EventService {
  emit(event: GameEvent): Promise<void>;
  getPending(): GameEvent[];
  clear(): void;
  playSound(slug: string, options?: { volume?: number; targetPlayerIds?: number[] }): Promise<void>;
  log(message: string, targetPlayerIds?: number[]): Promise<void>;
  toast(options: {
    message: string;
    type?: string;
    duration?: number;
    targetPlayerIds?: number[];
  }): Promise<void>;
  animate(
    targetId: string,
    effect: string,
    options?: { targetPlayerIds?: number[] },
  ): Promise<void>;
}

/**
 * Service context passed to all phase methods.
 */
export interface ServiceContext<TState extends GameState = GameState> {
  content: ContentService;
  playerContent: PlayerContentService;
  date: DateService;
  llm: LLMService;
  effects: EffectService<TState>;
  events: EventService;
  random: RandomService;
  words: WordService;
  topics: TopicService;
  embeddings: EmbeddingService;
  images: ImageService;
  voting: VotingService;
}

export interface VotingService {
  vote(key: string, optionId: string): Promise<void>;
  getVote(key: string): Promise<string | null>;
  tally(key: string, options?: { matchOnly?: boolean }): Promise<Record<string, number>>;
}
