import { GameState, type Player } from "../../sdk";

export type VoteAction = { name: "vote"; data: { optionId: string } };
export type SubmitContentAction = {
  name: "submit_content";
  data: {
    postA: { title: string; body: string };
    postB: { title: string; body: string };
  };
};
export type BiggestAHAction = VoteAction | SubmitContentAction;

/** A post in the comparison */
export interface Post {
  id: string;
  title: string;
  body: string;
}

export class BiggestAHState extends GameState {
  players: Player[] = [];
  /** The content key for this voting session */
  contentKey = "";
  /** The two posts being compared */
  postA: Post | null = null;
  postB: Post | null = null;
  /** Whether the player has voted */
  hasVoted = false;
  /** The player's vote (postA or postB) */
  playerVote: string | null = null;
  /** Vote tallies after voting */
  tallies: Record<string, number> | null = null;
  /** Content key returned after a user-generated submission */
  submittedContentKey: string | null = null;
}

export interface BiggestAHClientState {
  contentKey: string;
  postA: Post | null;
  postB: Post | null;
  hasVoted: boolean;
  playerVote: string | null;
  tallies: Record<string, number> | null;
  totalVotes: number;
  submittedContentKey: string | null;
}
