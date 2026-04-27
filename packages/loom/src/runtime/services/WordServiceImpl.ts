/**
 * Word service implementations.
 *
 * Optimized with pre-computed indices for O(1) lookups by length/frequency.
 */

import type { RandomService } from "../../sdk/core/services/RandomService";
import type {
  AnagramOptions,
  RandomWordOptions,
  ScriptableWordService,
  WordFrequency,
  WordService,
} from "../../sdk/core/services/WordService";
import { getWordList, type WordEntry } from "../data/scowl-wordlist";

/**
 * Build an index key for length + frequency combinations.
 */
function indexKey(length: number, frequency: WordFrequency): string {
  return `${length}:${frequency}`;
}

/**
 * Pre-computed indices for fast word lookups.
 */
interface WordIndex {
  all: WordEntry[];
  wordSet: Set<string>;
  frequencyMap: Map<string, WordFrequency>;
  byLength: Map<number, WordEntry[]>;
  byFrequency: Map<WordFrequency, WordEntry[]>;
  byLengthAndFrequency: Map<string, WordEntry[]>;
}

/**
 * Build indices from a word list.
 */
function buildIndex(wordList: WordEntry[]): WordIndex {
  const wordSet = new Set<string>();
  const frequencyMap = new Map<string, WordFrequency>();
  const byLength = new Map<number, WordEntry[]>();
  const byFrequency = new Map<WordFrequency, WordEntry[]>();
  const byLengthAndFrequency = new Map<string, WordEntry[]>();

  for (const entry of wordList) {
    const word = entry.word.toUpperCase();
    wordSet.add(word);
    frequencyMap.set(word, entry.frequency);

    // Index by length
    const lenBucket = byLength.get(word.length);
    if (lenBucket) {
      lenBucket.push(entry);
    } else {
      byLength.set(word.length, [entry]);
    }

    // Index by frequency
    const freqBucket = byFrequency.get(entry.frequency);
    if (freqBucket) {
      freqBucket.push(entry);
    } else {
      byFrequency.set(entry.frequency, [entry]);
    }

    // Index by length + frequency
    const key = indexKey(word.length, entry.frequency);
    const combo = byLengthAndFrequency.get(key);
    if (combo) {
      combo.push(entry);
    } else {
      byLengthAndFrequency.set(key, [entry]);
    }
  }

  return { all: wordList, wordSet, frequencyMap, byLength, byFrequency, byLengthAndFrequency };
}

/**
 * Cached word index. Built lazily on first access, shared across all service instances.
 */
let cachedIndex: WordIndex | null = null;

/**
 * Get the shared word index. Builds lazily on first access.
 */
function getWordIndex(wordList: WordEntry[] = getWordList()): WordIndex {
  if (cachedIndex === null) {
    cachedIndex = buildIndex(wordList);
  }
  return cachedIndex;
}

/**
 * Check if a word matches the given options (for complex filters).
 */
function matchesOptions(word: string, options: RandomWordOptions): boolean {
  if (options.startsWith && !word.startsWith(options.startsWith.toUpperCase())) {
    return false;
  }
  if (options.endsWith && !word.endsWith(options.endsWith.toUpperCase())) {
    return false;
  }
  if (options.contains && options.contains.length > 0) {
    const letters = options.contains.map((l) => l.toUpperCase());
    if (!letters.every((l) => word.includes(l))) {
      return false;
    }
  }
  return true;
}

/**
 * Get the best starting bucket for the given options.
 * Returns the smallest pre-indexed bucket that satisfies length/frequency constraints.
 */
function getStartingBucket(index: WordIndex, options?: RandomWordOptions): WordEntry[] {
  if (!options) return index.all;

  const { length, frequency } = options;
  const freqs = frequency ? (Array.isArray(frequency) ? frequency : [frequency]) : null;

  // Best case: exact length + single frequency
  if (length !== undefined && freqs?.length === 1) {
    return index.byLengthAndFrequency.get(indexKey(length, freqs[0])) ?? [];
  }

  // Exact length only
  if (length !== undefined) {
    const bucket = index.byLength.get(length) ?? [];
    if (freqs) {
      return bucket.filter((e) => freqs.includes(e.frequency));
    }
    return bucket;
  }

  // Single frequency only
  if (freqs?.length === 1) {
    return index.byFrequency.get(freqs[0]) ?? [];
  }

  // Multiple frequencies
  if (freqs) {
    return index.all.filter((e) => freqs.includes(e.frequency));
  }

  return index.all;
}

/**
 * Check if options require complex filtering (beyond length/frequency).
 */
function needsComplexFilter(options?: RandomWordOptions): boolean {
  if (!options) return false;
  return !!(
    options.minLength ||
    options.maxLength ||
    options.startsWith ||
    options.endsWith ||
    (options.contains && options.contains.length > 0)
  );
}

/**
 * Pick N unique random indices from an array.
 * Uses Set-based rejection sampling for small counts, falls back to shuffle for large counts.
 */
async function pickRandomIndices(
  length: number,
  count: number,
  random: RandomService,
): Promise<number[]> {
  if (count >= length * 0.5) {
    const indices = Array.from({ length }, (_, i) => i);
    return (await random.shuffle(indices)).slice(0, count);
  }

  const picked = new Set<number>();
  while (picked.size < count && picked.size < length) {
    picked.add(await random.randomInt(0, length - 1));
  }
  return [...picked];
}

/**
 * Create a word service with the full English dictionary (~106k words).
 * Uses pre-computed indices for O(1) lookups by length/frequency.
 * The index is shared across all service instances (singleton).
 */
export function createWordService(
  random: RandomService,
  wordList: WordEntry[] = getWordList(),
): WordService {
  const index = getWordIndex(wordList);

  /**
   * Get filtered candidates based on options.
   * Uses indexed buckets for fast access, then applies complex filters if needed.
   */
  function getCandidates(options?: RandomWordOptions): WordEntry[] {
    let candidates = getStartingBucket(index, options);

    // Apply length range filters if needed
    if (options?.minLength !== undefined) {
      candidates = candidates.filter((e) => e.word.length >= options.minLength!);
    }
    if (options?.maxLength !== undefined) {
      candidates = candidates.filter((e) => e.word.length <= options.maxLength!);
    }

    // Apply complex string filters
    if (needsComplexFilter(options)) {
      candidates = candidates.filter((e) => matchesOptions(e.word, options!));
    }

    return candidates;
  }

  return {
    async isValidWord(word: string): Promise<boolean> {
      return index.wordSet.has(word.toUpperCase());
    },

    async getRandomWord(options?: RandomWordOptions): Promise<string> {
      const candidates = getCandidates(options);
      if (candidates.length === 0) {
        throw new Error("No words match the given constraints");
      }
      const idx = await random.randomInt(0, candidates.length - 1);
      return candidates[idx].word;
    },

    async getRandomWords(count: number, options?: RandomWordOptions): Promise<string[]> {
      const candidates = getCandidates(options);
      if (candidates.length === 0) return [];

      const indices = await pickRandomIndices(candidates.length, count, random);
      return indices.map((i) => candidates[i].word);
    },

    async getWordsByPattern(pattern: string, limit = 10): Promise<string[]> {
      const upperPattern = pattern.toUpperCase();
      const regex = new RegExp(`^${upperPattern.replace(/[_?]/g, ".")}$`);

      const patternLength = upperPattern.length;
      const bucket = index.byLength.get(patternLength) ?? [];

      const results: string[] = [];
      for (const entry of bucket) {
        if (regex.test(entry.word)) {
          results.push(entry.word);
          if (results.length >= limit) break;
        }
      }
      return results;
    },

    async getAnagrams(letters: string, options?: AnagramOptions): Promise<string[]> {
      const available = letters.toUpperCase().split("");
      const minLength = options?.minLength ?? 2;
      const limit = options?.limit ?? 50;
      const allowPartial = options?.allowPartial ?? true;
      const allowReuse = options?.allowReuse ?? false;
      const mustInclude = options?.mustInclude?.toUpperCase();

      const letterSet = new Set(available);

      const letterCounts = new Map<string, number>();
      if (!allowReuse) {
        for (const char of available) {
          letterCounts.set(char, (letterCounts.get(char) ?? 0) + 1);
        }
      }

      const results: string[] = [];

      const MAX_REUSE_WORD_LENGTH = 17;
      const maxLen = allowReuse ? MAX_REUSE_WORD_LENGTH : available.length;

      for (let len = minLength; len <= maxLen; len++) {
        const bucket = index.byLength.get(len) ?? [];

        for (const entry of bucket) {
          if (!allowPartial && !allowReuse && entry.word.length !== letters.length) continue;

          if (mustInclude && !entry.word.includes(mustInclude)) continue;

          let valid = true;

          if (allowReuse) {
            for (const char of entry.word) {
              if (!letterSet.has(char)) {
                valid = false;
                break;
              }
            }
          } else {
            const wordCounts = new Map<string, number>();

            for (const char of entry.word) {
              const needed = (wordCounts.get(char) ?? 0) + 1;
              wordCounts.set(char, needed);

              if (needed > (letterCounts.get(char) ?? 0)) {
                valid = false;
                break;
              }
            }
          }

          if (valid) {
            results.push(entry.word);
            if (results.length >= limit) return results;
          }
        }
      }

      return results;
    },

    async getWordFrequency(word: string): Promise<WordFrequency | undefined> {
      return index.frequencyMap.get(word.toUpperCase());
    },
  };
}

/**
 * Create a scriptable word service for testing.
 * Allows queuing specific words/validations for deterministic tests.
 */
export function createScriptableWordService(
  random: RandomService,
  wordList: WordEntry[] = getWordList(),
): ScriptableWordService {
  const queues = {
    randomWord: [] as string[],
    validation: new Map<string, boolean>(),
  };

  const fallback = createWordService(random, wordList);

  return {
    async isValidWord(word: string): Promise<boolean> {
      const override = queues.validation.get(word.toUpperCase());
      if (override !== undefined) {
        return override;
      }
      return fallback.isValidWord(word);
    },

    async getRandomWord(options?: RandomWordOptions): Promise<string> {
      if (queues.randomWord.length > 0) {
        return queues.randomWord.shift()!;
      }
      return fallback.getRandomWord(options);
    },

    async getRandomWords(count: number, options?: RandomWordOptions): Promise<string[]> {
      return fallback.getRandomWords(count, options);
    },

    async getWordsByPattern(pattern: string, limit?: number): Promise<string[]> {
      return fallback.getWordsByPattern(pattern, limit);
    },

    async getAnagrams(letters: string, options?: AnagramOptions): Promise<string[]> {
      return fallback.getAnagrams(letters, options);
    },

    async getWordFrequency(word: string): Promise<WordFrequency | undefined> {
      return fallback.getWordFrequency(word);
    },

    queueRandomWord(word: string): void {
      queues.randomWord.push(word);
    },

    queueValidation(word: string, isValid: boolean): void {
      queues.validation.set(word.toUpperCase(), isValid);
    },

    clearQueue(): void {
      queues.randomWord.length = 0;
      queues.validation.clear();
    },
  };
}

/**
 * No-op word service for tests that don't care about word operations.
 */
export const noopWords: WordService = {
  async isValidWord(_word: string): Promise<boolean> {
    return true;
  },
  async getRandomWord(_options?: RandomWordOptions): Promise<string> {
    return "APPLE";
  },
  async getRandomWords(count: number, _options?: RandomWordOptions): Promise<string[]> {
    return Array(count).fill("APPLE");
  },
  async getWordsByPattern(_pattern: string, _limit?: number): Promise<string[]> {
    return ["APPLE"];
  },
  async getAnagrams(_letters: string, _options?: AnagramOptions): Promise<string[]> {
    return ["APPLE"];
  },
  async getWordFrequency(_word: string): Promise<WordFrequency | undefined> {
    return "common";
  },
};
