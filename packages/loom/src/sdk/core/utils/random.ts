/**
 * Random utility functions for game development.
 *
 * @deprecated Use `services.random.*` instead for controllable randomness.
 * These standalone functions use Math.random() directly and cannot be
 * scripted for testing. They remain available for backwards compatibility.
 */

/**
 * Generate random integer in range [min, max] (inclusive).
 *
 * @param min - Minimum value (inclusive)
 * @param max - Maximum value (inclusive)
 * @returns Random integer between min and max
 *
 * @example
 * ```typescript
 * const diceRoll = randomInt(1, 6);
 * ```
 */
export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Pick one random element from array.
 * Throws if array is empty.
 *
 * @param array - Array to pick from
 * @returns Random element from array
 * @throws Error if array is empty
 *
 * @example
 * ```typescript
 * const startPlayer = randomChoice(players);
 * ```
 */
export function randomChoice<T>(array: T[]): T {
  if (array.length === 0) {
    throw new Error("Cannot pick from empty array");
  }
  return array[Math.floor(Math.random() * array.length)];
}

interface WeightedItem<T> {
  item: T;
  weight: number;
}

/**
 * Pick one element based on weights.
 * Higher weight = higher probability.
 *
 * @param items - Array of items with weights
 * @returns Randomly selected item based on weights
 *
 * @example
 * ```typescript
 * const loot = weightedChoice([
 *   { item: "common", weight: 70 },
 *   { item: "rare", weight: 25 },
 *   { item: "legendary", weight: 5 },
 * ]);
 * ```
 */
export function weightedChoice<T>(items: WeightedItem<T>[]): T {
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

  // Fallback (shouldn't reach due to floating point)
  return items[items.length - 1].item;
}

/**
 * Returns true or false with 50/50 probability.
 *
 * @returns Random boolean
 *
 * @example
 * ```typescript
 * const goesFirst = coinFlip();
 * ```
 */
export function coinFlip(): boolean {
  return Math.random() < 0.5;
}
