/**
 * Standard playing card utilities for card games.
 */

/** Standard playing card suits */
export type Suit = "hearts" | "diamonds" | "clubs" | "spades";

/** Standard playing card ranks */
export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";

/**
 * Standard playing card data.
 * Plain data interface for use in game state.
 */
export interface StandardCardData {
  id: string;
  suit: Suit;
  rank: Rank;
}

/** All suits in standard order */
export const SUITS: readonly Suit[] = ["hearts", "diamonds", "clubs", "spades"];

/** All ranks in standard order (A through K) */
export const RANKS: readonly Rank[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

/** Unicode symbols for each suit */
export const SUIT_SYMBOLS: Record<Suit, string> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

/** Standard colors for each suit (red/black) */
export const SUIT_COLORS: Record<Suit, string> = {
  hearts: "#e94560",
  diamonds: "#e94560",
  clubs: "#1a1a2e",
  spades: "#1a1a2e",
};

/**
 * Get numeric value of a rank for comparison.
 * A=14, K=13, Q=12, J=11, 10=10, ..., 2=2
 *
 * @param rank - Card rank
 * @returns Numeric value (2-14)
 *
 * @example
 * ```typescript
 * rankValue("A") // 14
 * rankValue("K") // 13
 * rankValue("2") // 2
 * ```
 */
export function rankValue(rank: Rank): number {
  switch (rank) {
    case "A":
      return 14;
    case "K":
      return 13;
    case "Q":
      return 12;
    case "J":
      return 11;
    default:
      return Number.parseInt(rank, 10);
  }
}

/**
 * Compare two ranks for sorting.
 * Returns negative if a < b, positive if a > b, zero if equal.
 *
 * @param a - First rank
 * @param b - Second rank
 * @returns Comparison result (-1, 0, or 1)
 *
 * @example
 * ```typescript
 * // Sort hand by rank (low to high)
 * hand.sort((a, b) => compareRanks(a.rank, b.rank));
 *
 * // Sort hand by rank (high to low)
 * hand.sort((a, b) => compareRanks(b.rank, a.rank));
 * ```
 */
export function compareRanks(a: Rank, b: Rank): number {
  const diff = rankValue(a) - rankValue(b);
  if (diff < 0) return -1;
  if (diff > 0) return 1;
  return 0;
}

/**
 * Create a standard 52-card deck.
 * Cards are in suit-then-rank order, not shuffled.
 *
 * @returns Array of 52 StandardCardData objects
 *
 * @example
 * ```typescript
 * const deck = createStandardDeck();
 * shuffle(deck);
 * const hand = deal(deck, 7);
 * ```
 */
export function createStandardDeck(): StandardCardData[] {
  const deck: StandardCardData[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}
