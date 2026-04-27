import { GameState, type Player } from "../../sdk";

export type SurveySaysAction = { name: "guess"; data?: string };

/** A survey answer with its point value and reveal state. */
export interface Answer {
  text: string;
  points: number;
  revealed: boolean;
}

export class SurveySaysReactState extends GameState {
  players: Player[] = [];
  question = "";
  answers: Answer[] = [];
  score = 0;
  /** Points earned in the current round */
  roundScore = 0;
  /** Wrong guesses remaining before game over */
  lives = 3;
  timerStartedAt: number | null = null;
  /** All answers revealed or out of lives */
  roundComplete = false;
}

export interface SurveySaysClientState {
  question: string;
  answers: Array<{
    position: number;
    text: string;
    points: number;
    revealed: boolean;
  }>;
  score: number;
  lives: number;
  timerStartedAt: number | null;
  roundComplete: boolean;
  isPerfectRound: boolean;
}
