/**
 * Calculate score for a word.
 * - 4-letter words: 1 point
 * - Longer words: 1 point per letter
 * - Pangram (uses all 7 letters): 7 bonus points
 */
export function scoreWord(word: string, allLetters: Set<string>): number {
  const length = word.length;

  if (length < 4) return 0;

  let points = length === 4 ? 1 : length;

  const uniqueLetters = new Set(word.toUpperCase().split(""));
  const isPangram = uniqueLetters.size === allLetters.size;

  if (isPangram) {
    points += 7;
  }

  return points;
}

/**
 * Check if a word uses only available letters.
 */
export function isValidWord(
  word: string,
  availableLetters: Set<string>,
): { valid: boolean; reason?: string } {
  const upperWord = word.toUpperCase();

  for (const letter of upperWord) {
    if (!availableLetters.has(letter)) {
      return { valid: false, reason: `Letter ${letter} not available` };
    }
  }

  return { valid: true };
}
