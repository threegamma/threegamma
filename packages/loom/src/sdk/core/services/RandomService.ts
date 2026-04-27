/**
 * Random service interface for deterministic/controllable randomness.
 *
 * Games use this service for all random operations. In production, it uses
 * Math.random(). In testing, it can be replaced with a scriptable version
 * that returns queued results for deterministic behavior.
 */

/**
 * Item with weight for weighted random selection.
 */
export interface WeightedItem<T> {
  item: T;
  weight: number;
}

/**
 * Service for random operations.
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 *
 * @example Production usage in a phase
 * ```typescript
 * async onAction(services, state, playerId, action) {
 *   // Draw a random card
 *   const card = await services.random.randomChoice(state.deck);
 *
 *   // Roll a die
 *   const roll = await services.random.randomInt(1, 6);
 *
 *   // 50/50 chance
 *   if (await services.random.coinFlip()) {
 *     // heads
 *   }
 * }
 * ```
 */
export interface RandomService {
  /**
   * Generate random integer in range [min, max] (inclusive).
   */
  randomInt(min: number, max: number): Promise<number>;

  /**
   * Pick one random element from array.
   * @throws Error if array is empty
   */
  randomChoice<T>(array: T[]): Promise<T>;

  /**
   * Pick one element based on weights. Higher weight = higher probability.
   * @throws Error if items array is empty
   */
  weightedChoice<T>(items: WeightedItem<T>[]): Promise<T>;

  /**
   * Returns true or false with 50/50 probability.
   */
  coinFlip(): Promise<boolean>;

  /**
   * Shuffle array and return a new array with elements in random order.
   */
  shuffle<T>(array: T[]): Promise<T[]>;
}

/**
 * Extended random service that allows queueing specific results.
 * Used for testing scenarios where you need deterministic outcomes.
 *
 * @example Test scenario setup
 * ```typescript
 * const random = createScriptableRandomService();
 *
 * // Queue specific shuffle result (e.g., stack the deck)
 * random.queueShuffleResult([card1, card2, card3, ...]);
 *
 * // Queue specific draw result
 * random.queueRandomChoice(aceOfSpades);
 *
 * // Now when game code calls shuffle/randomChoice, it gets queued results
 * ```
 */
export interface ScriptableRandomService extends RandomService {
  /**
   * Snapshot of queued deterministic random values.
   */
  getQueueState(): ScriptableRandomQueueState;

  /**
   * Replace queued deterministic random values.
   */
  setQueueState(state: ScriptableRandomQueueState): void;

  /**
   * Queue a specific result for the next randomInt call.
   * Multiple calls queue multiple results (FIFO).
   */
  queueRandomInt(result: number): void;

  /**
   * Queue a specific result for the next randomChoice call.
   * Multiple calls queue multiple results (FIFO).
   */
  queueRandomChoice<T>(result: T): void;

  /**
   * Queue a specific result for the next coinFlip call.
   * Multiple calls queue multiple results (FIFO).
   */
  queueCoinFlip(result: boolean): void;

  /**
   * Queue a specific result for the next shuffle call.
   * The array passed to shuffle will be mutated to match this order.
   * Multiple calls queue multiple results (FIFO).
   */
  queueShuffleResult<T>(result: T[]): void;

  /**
   * Clear all queued results.
   */
  clearQueue(): void;
}

/**
 * Serializable snapshot of queued scriptable random values.
 */
export interface ScriptableRandomQueueState {
  randomInt: number[];
  randomChoice: unknown[];
  coinFlip: boolean[];
  shuffle: unknown[][];
}
