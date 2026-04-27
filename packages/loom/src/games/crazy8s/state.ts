import { GameState, type Player, type StandardCardData, type Suit } from "../../sdk";

/**
 * Action types for type-safe client-server communication.
 */
export type PlayCardAction = { name: "play_card"; data: { targetId: string } };
export type DrawCardAction = { name: "draw_card" };
export type PlayingAction = PlayCardAction | DrawCardAction;

export type SelectSuitAction = { name: "select_suit"; data: Suit };

export type Crazy8sAction = PlayingAction | SelectSuitAction;

/**
 * Game state for Crazy 8s (React mode).
 */
export class Crazy8sReactState extends GameState {
  players: Player[] = [];
  currentPlayer = 0;

  /** Per-player hands */
  hands = new Map<number, StandardCardData[]>();

  /** Cards remaining to draw */
  drawPile: StandardCardData[] = [];

  /** Cards that have been played */
  discardPile: StandardCardData[] = [];

  /** Currently active suit (set by 8s) */
  activeSuit?: Suit;

  /** Status message for display */
  statusMessage = "";
}

/**
 * Client-visible state shape sent to the React component.
 */
export interface Crazy8sPlayer {
  playerId: number;
  username: string;
  cardCount: number;
}

export interface Crazy8sClientState {
  /** The viewing player's hand */
  hand: StandardCardData[];
  /** All players in the game (including the viewer) */
  players: Crazy8sPlayer[];
  /** Top card of the discard pile (face up) */
  topDiscard: StandardCardData | null;
  /** Number of cards in the draw pile */
  drawPileCount: number;
  /** The currently active suit */
  activeSuit: Suit | undefined;
  /** Current player ID */
  currentPlayer: number;
  /** Status message */
  statusMessage: string;
  /** Whether suit selection is pending */
  selectingSuit: boolean;
}
