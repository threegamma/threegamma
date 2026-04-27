/**
 * Random service implementations.
 */

import type {
  RandomService,
  ScriptableRandomQueueState,
  ScriptableRandomService,
  WeightedItem,
} from "../../sdk/core/services/RandomService";

/**
 * Create a standard random service using Math.random().
 * Used in production environments.
 *
 * All methods are async to match SDK interface (returns Promises).
 */
export function createRandomService(): RandomService {
  return {
    async randomInt(min: number, max: number): Promise<number> {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    },

    async randomChoice<T>(array: T[]): Promise<T> {
      if (array.length === 0) {
        throw new Error("Cannot pick from empty array");
      }
      return array[Math.floor(Math.random() * array.length)];
    },

    async weightedChoice<T>(items: WeightedItem<T>[]): Promise<T> {
      if (items.length === 0) {
        throw new Error("Cannot pick from empty array");
      }

      const totalWeight = items.reduce((sum, { weight }) => sum + weight, 0);
      let random = Math.random() * totalWeight;

      for (const { item, weight } of items) {
        random -= weight;
        if (random <= 0) {
          return item;
        }
      }

      return items[items.length - 1].item;
    },

    async coinFlip(): Promise<boolean> {
      return Math.random() < 0.5;
    },

    async shuffle<T>(array: T[]): Promise<T[]> {
      const result = [...array];
      for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
      }
      return result;
    },
  };
}

/**
 * Create a scriptable random service for testing.
 * Allows queueing specific results; falls back to Math.random() when queue is empty.
 */
export function createScriptableRandomService(): ScriptableRandomService {
  const queues: ScriptableRandomQueueState = {
    randomInt: [] as number[],
    randomChoice: [] as unknown[],
    coinFlip: [] as boolean[],
    shuffle: [] as unknown[][],
  };

  const fallback = createRandomService();

  return {
    getQueueState(): ScriptableRandomQueueState {
      return {
        randomInt: [...queues.randomInt],
        randomChoice: structuredClone(queues.randomChoice),
        coinFlip: [...queues.coinFlip],
        shuffle: structuredClone(queues.shuffle),
      };
    },

    setQueueState(state: ScriptableRandomQueueState): void {
      queues.randomInt = [...state.randomInt];
      queues.randomChoice = structuredClone(state.randomChoice);
      queues.coinFlip = [...state.coinFlip];
      queues.shuffle = structuredClone(state.shuffle);
    },

    async randomInt(min: number, max: number): Promise<number> {
      if (queues.randomInt.length > 0) {
        return queues.randomInt.shift()!;
      }
      return fallback.randomInt(min, max);
    },

    async randomChoice<T>(array: T[]): Promise<T> {
      if (array.length === 0) {
        throw new Error("Cannot pick from empty array");
      }
      if (queues.randomChoice.length > 0) {
        return queues.randomChoice.shift() as T;
      }
      return fallback.randomChoice(array);
    },

    async weightedChoice<T>(items: WeightedItem<T>[]): Promise<T> {
      if (items.length === 0) {
        throw new Error("Cannot pick from empty array");
      }
      if (queues.randomChoice.length > 0) {
        return queues.randomChoice.shift() as T;
      }
      return fallback.weightedChoice(items);
    },

    async coinFlip(): Promise<boolean> {
      if (queues.coinFlip.length > 0) {
        return queues.coinFlip.shift()!;
      }
      return fallback.coinFlip();
    },

    async shuffle<T>(array: T[]): Promise<T[]> {
      if (queues.shuffle.length > 0) {
        return queues.shuffle.shift() as T[];
      }
      return fallback.shuffle(array);
    },

    queueRandomInt(result: number): void {
      queues.randomInt.push(result);
    },

    queueRandomChoice<T>(result: T): void {
      queues.randomChoice.push(result);
    },

    queueCoinFlip(result: boolean): void {
      queues.coinFlip.push(result);
    },

    queueShuffleResult<T>(result: T[]): void {
      queues.shuffle.push(result);
    },

    clearQueue(): void {
      queues.randomInt.length = 0;
      queues.randomChoice.length = 0;
      queues.coinFlip.length = 0;
      queues.shuffle.length = 0;
    },
  };
}

/**
 * No-op random service that always returns predictable values.
 * Useful for tests that don't care about randomness.
 */
export const noopRandom: RandomService = {
  async randomInt(_min: number, max: number): Promise<number> {
    return max;
  },
  async randomChoice<T>(array: T[]): Promise<T> {
    if (array.length === 0) {
      throw new Error("Cannot pick from empty array");
    }
    return array[0];
  },
  async weightedChoice<T>(items: WeightedItem<T>[]): Promise<T> {
    if (items.length === 0) {
      throw new Error("Cannot pick from empty array");
    }
    return items[0].item;
  },
  async coinFlip(): Promise<boolean> {
    return true;
  },
  async shuffle<T>(array: T[]): Promise<T[]> {
    return [...array];
  },
};
