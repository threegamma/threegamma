import type { StandardCardData } from "../../../sdk";
import type { Crazy8sReactState } from "../state";

/**
 * Clockwise turn order as player array indices.
 * Visual seat fill is [top, top-left, top-right, bottom-left, bottom-right].
 * Clockwise from viewer: viewer → bottom-left → top-left → top → top-right → bottom-right.
 * This maps to indices: [0, 4, 2, 1, 3, 5] for a 6-player game.
 */
const CLOCKWISE_INDEX_ORDER = [0, 4, 2, 1, 3, 5];

/**
 * Get next player in clockwise table order.
 * Seats fill visually (top first), but turns advance clockwise.
 */
export function getNextPlayerClockwise(players: { id: number }[], currentPlayerId: number): number {
  const currentIdx = players.findIndex((p) => p.id === currentPlayerId);
  if (currentIdx === -1) throw new Error("Current player not found");

  // Find current player's position in clockwise order
  const clockwisePos = CLOCKWISE_INDEX_ORDER.indexOf(currentIdx);

  // Find next occupied seat clockwise
  for (let i = 1; i <= CLOCKWISE_INDEX_ORDER.length; i++) {
    const nextClockwisePos = (clockwisePos + i) % CLOCKWISE_INDEX_ORDER.length;
    const nextIdx = CLOCKWISE_INDEX_ORDER[nextClockwisePos];
    if (nextIdx < players.length) {
      return players[nextIdx].id;
    }
  }

  throw new Error("No next player found");
}

/** 8s are always playable (wild). Otherwise: match the active suit (set when an 8 is played) or the top card's rank. */
export function canPlayCard(state: Crazy8sReactState, card: StandardCardData): boolean {
  if (state.discardPile.length === 0) return true;
  const topCard = state.discardPile[state.discardPile.length - 1];
  if (card.rank === "8") return true;
  if (state.activeSuit && card.suit === state.activeSuit) return true;
  if (card.rank === topCard.rank) return true;
  return false;
}

export function hasValidPlay(state: Crazy8sReactState, playerId: number): boolean {
  const hand = state.hands.get(playerId) ?? [];
  return hand.some((card) => canPlayCard(state, card));
}

export function findCard(
  state: Crazy8sReactState,
  playerId: number,
  cardId: string,
): { hand: StandardCardData[]; card: StandardCardData } {
  const hand = state.hands.get(playerId);
  if (!hand) throw new Error("Player has no hand");
  const card = hand.find((c) => c.id === cardId);
  if (!card) throw new Error("Card not found in hand");
  return { hand, card };
}

export function updateStatus(state: Crazy8sReactState): void {
  const player = state.players.find((p) => p.id === state.currentPlayer);
  state.statusMessage = `${player?.username ?? "Player"}'s turn`;
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
