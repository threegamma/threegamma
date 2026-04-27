import { GameState, type Player } from "../../sdk";

/**
 * Action types for type-safe client-server communication.
 */
export type SubmitCardsAction = { name: "submitCards"; data?: string[] };
export type SelectWinnerAction = { name: "selectWinner"; data: string };
export type AckAction = { name: "ack" };

export type YCAHAction = SubmitCardsAction | SelectWinnerAction | AckAction;

export interface OrangeCard {
  id: string;
  text: string;
  /** How many white cards players must submit (matches the number of blanks in the prompt) */
  pickCount: number;
}

export interface WhiteCard {
  id: string;
  text: string;
}

/** Server-side game state for YCombinator Against Humanity. */
export class YCAHReactState extends GameState {
  players: Player[] = [];

  /** Prompt cards with fill-in-the-blank text */
  orangeDeck: OrangeCard[] = [];
  /** Response cards available to draw */
  whiteDeck: WhiteCard[] = [];
  /** Used response cards; reshuffled into whiteDeck when it runs out */
  discardedWhite: WhiteCard[] = [];

  hands = new Map<number, WhiteCard[]>();
  /** Orange cards won by each player; count determines score */
  wonOrangeCards = new Map<number, OrangeCard[]>();

  currentCzarId = 0;
  /** The prompt card for the current round */
  currentOrangeCard: OrangeCard | null = null;
  /** Response cards submitted by each non-czar player this round */
  submissions = new Map<number, WhiteCard[]>();

  /** Player chosen by the czar as this round's winner */
  roundWinnerId: number | null = null;
  /** Players who acknowledged the round result (ready for next round) */
  ackedPlayers = new Set<number>();

  /** Number of orange cards needed to win */
  winningScore = 5;
}

// ---------------------------------------------------------------------------
// Client state — the shape sent to the React component via clientState()
// ---------------------------------------------------------------------------

/** Client-side game phase. Keeps the view in sync with game state — both
 *  PlayArea and PlayerArea switch on this to determine what to render. */
export type YCAHPhase = "submitting" | "judging" | "result";

export interface YCAHPlayer {
  playerId: number;
  username: string;
  score: number;
  isCzar: boolean;
  hasSubmitted: boolean;
}

export interface YCAHSubmission {
  id: string;
  cards: WhiteCard[];
}

export interface YCAHRoundResult {
  winnerUsername: string;
  winnerId: number;
  winningCards: WhiteCard[];
  orangeCard: OrangeCard;
  ackedCount: number;
  totalPlayers: number;
  hasAcked: boolean;
}

export interface YCAHClientState {
  phase: YCAHPhase;
  hand: WhiteCard[];
  players: YCAHPlayer[];
  currentOrangeCard: OrangeCard | null;
  viewerIsCzar: boolean;
  czarUsername: string;
  hasSubmitted: boolean;
  viewerSubmission: WhiteCard[] | null;
  submissionCount: number;
  nonCzarCount: number;
  submissions: YCAHSubmission[];
  pickCount: number;
  winningScore: number;
  roundResult: YCAHRoundResult | null;
}
