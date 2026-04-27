/**
 * Word list loader using wordlist-english package.
 *
 * This module provides the full English word list with frequency tiers,
 * including American English spelling variants.
 *
 * The wordlist-english package provides SCOWL-based word lists organized
 * by frequency tiers (10, 20, 35, 40, 50, 55, 60, 70) where lower = more common.
 * We load both base English and American English words for each tier.
 *
 * We map these to our WordFrequency tiers:
 * - Tiers 10, 20, 35 → "common" (most frequently used words)
 * - Tiers 40, 50, 55 → "medium" (moderately common words)
 * - Tiers 60, 70 → "rare" (uncommon/obscure words)
 */

/// <reference path="../../types/wordlist-english.d.ts" />
import wordlistEnglish from "wordlist-english";

import type { WordFrequency } from "../../sdk/core/services/WordService";

/**
 * Word entry in the dictionary with frequency metadata.
 */
export interface WordEntry {
  word: string;
  frequency: WordFrequency;
}

/**
 * Mapping from wordlist-english frequency tiers to our WordFrequency type.
 */
type ScowlTier = 10 | 20 | 35 | 40 | 50 | 55 | 60 | 70;

const TIER_TO_FREQUENCY: Record<ScowlTier, WordFrequency> = {
  10: "common",
  20: "common",
  35: "common",
  40: "medium",
  50: "medium",
  55: "medium",
  60: "rare",
  70: "rare",
};

/**
 * Cached word list. Loaded lazily on first access.
 */
let cachedWordList: WordEntry[] | null = null;

/**
 * Load the full word list from wordlist-english.
 * This is called lazily on first use.
 */
function loadWordList(): WordEntry[] {
  const entries: WordEntry[] = [];
  const seen = new Set<string>();

  // Load words from each frequency tier
  const tiers: ScowlTier[] = [10, 20, 35, 40, 50, 55, 60, 70];

  for (const tier of tiers) {
    const frequency = TIER_TO_FREQUENCY[tier];

    // Load both base English and American English words for each tier.
    // American list contains spelling variants (color, honor, center) that aren't in base.
    const tierKeys = [`english/${tier}`, `english/american/${tier}`];

    for (const tierKey of tierKeys) {
      const words: string[] = wordlistEnglish[tierKey] ?? [];

      for (const word of words) {
        const upper = word.toUpperCase();

        // Skip duplicates (word might appear in multiple tiers)
        if (seen.has(upper)) continue;
        seen.add(upper);

        // Only include alphabetic words (no hyphens, apostrophes, etc.)
        if (!/^[A-Z]+$/.test(upper)) continue;

        // Skip very short words (1 letter) and very long words (>15 letters)
        if (upper.length < 2 || upper.length > 15) continue;

        entries.push({ word: upper, frequency });
      }
    }
  }

  return entries;
}

/**
 * Get the full word list. Loads lazily on first access.
 */
export function getWordList(): WordEntry[] {
  if (cachedWordList === null) {
    cachedWordList = loadWordList();
  }
  return cachedWordList;
}

/**
 * Check if the word list has been loaded.
 */
export function isWordListLoaded(): boolean {
  return cachedWordList !== null;
}

/**
 * Get statistics about the loaded word list.
 */
export function getWordListStats(): {
  total: number;
  common: number;
  medium: number;
  rare: number;
} {
  const list = getWordList();
  return {
    total: list.length,
    common: list.filter((w) => w.frequency === "common").length,
    medium: list.filter((w) => w.frequency === "medium").length,
    rare: list.filter((w) => w.frequency === "rare").length,
  };
}
