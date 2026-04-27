/**
 * Word service interface for dictionary-based word operations.
 *
 * Provides deterministic word generation and validation without LLM calls,
 * improving speed, cost, and randomness for word puzzle games.
 *
 * @example Usage in a phase
 * ```typescript
 * async onEnter(services, state) {
 *   // Generate a random 5-letter word for Wordle
 *   state.secretWord = await services.words.getRandomWord({
 *     length: 5,
 *     frequency: "common"
 *   });
 *   return state;
 * }
 *
 * async onEvent(services, state, playerId, eventName, data) {
 *   const guess = data as string;
 *
 *   // Validate without LLM call
 *   if (!(await services.words.isValidWord(guess))) {
 *     services.events.toast({ message: "Not a valid word", type: "error" });
 *     return { state };
 *   }
 *   // ...
 * }
 * ```
 */

/**
 * Word frequency tier for difficulty scaling.
 */
export type WordFrequency = "common" | "medium" | "rare";

/**
 * Options for random word selection.
 */
export interface RandomWordOptions {
  /** Exact length required */
  length?: number;
  /** Minimum length (inclusive) */
  minLength?: number;
  /** Maximum length (inclusive) */
  maxLength?: number;
  /** Word must start with this letter/prefix */
  startsWith?: string;
  /** Word must end with this letter/suffix */
  endsWith?: string;
  /** Word must contain all of these letters */
  contains?: string[];
  /** Filter by frequency tier(s) */
  frequency?: WordFrequency | WordFrequency[];
}

/**
 * Options for anagram search.
 */
export interface AnagramOptions {
  /** Minimum word length to return */
  minLength?: number;
  /** Maximum results to return */
  limit?: number;
  /** Allow partial anagrams (not using all letters). Default: true */
  allowPartial?: boolean;
  /** Allow reusing letters unlimited times. Default: false */
  allowReuse?: boolean;
  /** Word must contain this letter (for Spelling Bee center letter). */
  mustInclude?: string;
}

/**
 * Service for dictionary-based word operations.
 *
 * All methods return Promises as they may be executed remotely
 * via the CommandSerializer/CommandExecutor pattern.
 */
export interface WordService {
  /**
   * Check if a word exists in the dictionary.
   *
   * @param word - The word to validate (case-insensitive)
   * @returns true if the word is valid
   */
  isValidWord(word: string): Promise<boolean>;

  /**
   * Get a random word matching the given constraints.
   *
   * @param options - Constraints for word selection
   * @returns A random word matching the constraints
   * @throws Error if no words match the constraints
   */
  getRandomWord(options?: RandomWordOptions): Promise<string>;

  /**
   * Get multiple random words matching the given constraints.
   *
   * @param count - Number of words to return
   * @param options - Constraints for word selection
   * @returns Array of random words (may be fewer than count if not enough match)
   */
  getRandomWords(count: number, options?: RandomWordOptions): Promise<string[]>;

  /**
   * Find words matching a pattern (for crosswords, hangman hints).
   * Pattern uses '_' or '?' for unknown letters.
   *
   * @param pattern - Pattern like "A_P_E" or "A?P?E"
   * @param limit - Maximum results to return (default: 10)
   * @returns Array of matching words
   *
   * @example
   * ```typescript
   * services.words.getWordsByPattern("A_PLE"); // ["APPLE", "AMPLE"]
   * services.words.getWordsByPattern("_AT");   // ["BAT", "CAT", "HAT", ...]
   * ```
   */
  getWordsByPattern(pattern: string, limit?: number): Promise<string[]>;

  /**
   * Find all valid words that can be made from the given letters.
   * Useful for Word-Builder, Scrabble-style games, and Spelling Bee.
   *
   * @param letters - Available letters (e.g., "AELPPS")
   * @param options - Search options
   * @returns Array of valid anagrams
   *
   * @example Scrabble-style (each letter used once)
   * ```typescript
   * services.words.getAnagrams("APPLE"); // ["APPLE", "LEAP", "PALE", "PEA", ...]
   * ```
   *
   * @example Spelling Bee (letters can be reused, must include center)
   * ```typescript
   * services.words.getAnagrams("AIGLNRT", {
   *   minLength: 4,
   *   allowReuse: true,
   *   mustInclude: "A",
   *   limit: 100
   * }); // ["AGAIN", "ALTAR", "RATING", "RAILING", ...]
   * ```
   */
  getAnagrams(letters: string, options?: AnagramOptions): Promise<string[]>;

  /**
   * Get the frequency tier of a word.
   * Useful for scoring or difficulty assessment.
   *
   * @param word - The word to check
   * @returns The frequency tier, or undefined if word not in dictionary
   */
  getWordFrequency(word: string): Promise<WordFrequency | undefined>;
}

/**
 * Extended word service that allows queueing specific results.
 * Used for testing scenarios where you need deterministic outcomes.
 *
 * @example Test scenario setup
 * ```typescript
 * const words = createScriptableWordService();
 *
 * // Queue specific word for next getRandomWord call
 * words.queueRandomWord("APPLE");
 *
 * // Override validation for a specific word
 * words.queueValidation("XYZZY", true);
 * ```
 */
export interface ScriptableWordService extends WordService {
  /**
   * Queue a specific result for the next getRandomWord call.
   * Multiple calls queue multiple results (FIFO).
   */
  queueRandomWord(word: string): void;

  /**
   * Override validation result for a specific word.
   */
  queueValidation(word: string, isValid: boolean): void;

  /**
   * Clear all queued results and overrides.
   */
  clearQueue(): void;
}
