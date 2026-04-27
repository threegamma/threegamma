/**
 * Array utility functions for game development.
 */

/**
 * Shuffle array in place using Fisher-Yates algorithm.
 * Mutates and returns the original array.
 *
 * @param array - Array to shuffle
 * @returns The same array, shuffled
 *
 * @example
 * ```typescript
 * const deck = createDeck();
 * shuffle(deck);
 * ```
 */
export function shuffle<T>(array: T[]): T[] {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/**
 * Remove and return N items from start of array.
 * Mutates the source array.
 *
 * @param source - Array to remove items from
 * @param count - Number of items to remove
 * @returns Array of removed items
 *
 * @example
 * ```typescript
 * const hand = deal(deck, 7); // Remove first 7 cards from deck
 * ```
 */
export function deal<T>(source: T[], count: number): T[] {
  return source.splice(0, count);
}

/**
 * Split array into two based on predicate.
 * Does not mutate original array.
 *
 * @param array - Array to partition
 * @param predicate - Function to test each element
 * @returns Tuple of [matching, notMatching]
 *
 * @example
 * ```typescript
 * const [camels, goods] = partition(hand, card => card.type === "camel");
 * ```
 */
export function partition<T>(array: T[], predicate: (item: T) => boolean): [T[], T[]] {
  const matching: T[] = [];
  const notMatching: T[] = [];
  for (const item of array) {
    if (predicate(item)) {
      matching.push(item);
    } else {
      notMatching.push(item);
    }
  }
  return [matching, notMatching];
}

/**
 * Find item by ID in array.
 *
 * @param items - Array of items with id property
 * @param id - ID to find
 * @returns The item if found, undefined otherwise
 *
 * @example
 * ```typescript
 * const card = findById(hand, "hearts-A");
 * if (card) {
 *   console.log(card.rank);
 * }
 * ```
 */
export function findById<T extends { id: string }>(items: T[], id: string): T | undefined {
  return items.find((item) => item.id === id);
}

/**
 * Remove item by ID from array.
 * Mutates the array.
 *
 * @param items - Array of items with id property
 * @param id - ID of item to remove
 * @returns The removed item if found, undefined otherwise
 *
 * @example
 * ```typescript
 * const card = removeById(hand, "hearts-A");
 * if (card) {
 *   discardPile.push(card);
 * }
 * ```
 */
export function removeById<T extends { id: string }>(items: T[], id: string): T | undefined {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return undefined;
  return items.splice(index, 1)[0];
}

/**
 * Move item from source array to target array by ID.
 * Mutates both arrays.
 *
 * @param source - Array to remove item from
 * @param target - Array to add item to
 * @param id - ID of item to move
 * @returns The moved item if found, undefined otherwise
 *
 * @example
 * ```typescript
 * // Play a card from hand to discard pile
 * const card = transfer(hand, discardPile, cardId);
 * ```
 */
export function transfer<T extends { id: string }>(
  source: T[],
  target: T[],
  id: string,
): T | undefined {
  const item = removeById(source, id);
  if (item) {
    target.push(item);
  }
  return item;
}
