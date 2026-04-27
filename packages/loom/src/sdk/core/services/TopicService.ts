/**
 * Topic service interface for LLM entropy injection.
 *
 * Provides random topics and themes to inject variety into LLM prompts,
 * preventing repetitive outputs in games that generate content dynamically.
 *
 * @example Usage in a phase
 * ```typescript
 * async onEnter(services, state) {
 *   // Get diverse topics for a Connections-style game
 *   const topics = await services.topics.getRandomTopics(5, {
 *     diverse: true,
 *     categories: ["pop-culture", "science", "everyday"]
 *   });
 *
 *   // Inject into LLM prompt for variety
 *   const group = await services.llm.call("generateConnectionsGroup", {
 *     topics: topics.map(t => t.label).join(", ")
 *   });
 *
 *   state.currentGroup = group;
 *   return state;
 * }
 * ```
 */

/**
 * Topic category for filtering.
 */
export type TopicCategory =
  | "pop-culture"
  | "science"
  | "technology"
  | "nature"
  | "health"
  | "food"
  | "history"
  | "geography"
  | "politics"
  | "economics"
  | "philosophy"
  | "language"
  | "arts"
  | "design"
  | "sports"
  | "games"
  | "travel"
  | "everyday-life"
  | "relationships"
  | "business"
  | "types-of-things";

/**
 * A topic for LLM entropy injection.
 */
export interface Topic {
  /** Unique identifier */
  id: string;
  /** Human-readable label (e.g., "90s Sitcoms", "Types of Clouds") */
  label: string;
  /** Category for filtering */
  category: TopicCategory;
}

/**
 * Options for random topic selection.
 */
export interface TopicOptions {
  /** Only include topics from these categories */
  categories?: TopicCategory[];
  /** Exclude topics from these categories */
  excludeCategories?: TopicCategory[];
  /** Ensure topics are from different categories (increases diversity) */
  diverse?: boolean;
}

/**
 * Service for topic-based LLM entropy injection.
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 */
export interface TopicService {
  /**
   * Get random topics for LLM prompt variety.
   *
   * @param count - Number of topics to return
   * @param options - Filtering options
   * @returns Array of random topics
   *
   * @example
   * ```typescript
   * // Get 5 diverse topics
   * const topics = await services.topics.getRandomTopics(5, { diverse: true });
   *
   * // Get topics from specific categories
   * const scienceTopics = await services.topics.getRandomTopics(3, {
   *   categories: ["science", "nature"]
   * });
   * ```
   */
  getRandomTopics(count: number, options?: TopicOptions): Promise<Topic[]>;

  /**
   * Get topics from a specific category.
   *
   * @param category - The category to filter by
   * @param count - Maximum topics to return (default: all in category)
   * @returns Array of topics in that category
   */
  getTopicsByCategory(category: TopicCategory, count?: number): Promise<Topic[]>;

  /**
   * Get all available topic categories.
   *
   * @returns Array of category names
   */
  getCategories(): Promise<TopicCategory[]>;
}

/**
 * Extended topic service that allows queueing specific results.
 * Used for testing scenarios where you need deterministic outcomes.
 *
 * @example Test scenario setup
 * ```typescript
 * const topics = createScriptableTopicService();
 *
 * // Queue specific topics for next getRandomTopics call
 * topics.queueTopics([
 *   { id: "birds", label: "Types of Birds", category: "nature" },
 *   { id: "90s-tv", label: "90s TV Shows", category: "pop-culture" }
 * ]);
 * ```
 */
export interface ScriptableTopicService extends TopicService {
  /**
   * Queue specific topics for the next getRandomTopics call.
   * Multiple calls queue multiple results (FIFO).
   */
  queueTopics(topics: Topic[]): void;

  /**
   * Clear all queued results.
   */
  clearQueue(): void;
}
