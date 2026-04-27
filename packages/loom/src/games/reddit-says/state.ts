import { GameState, type Player } from "../../sdk";

export type SubmitAnswerAction = { name: "tomorrow_answer"; data?: string };
export type GuessingAction = { name: "guess"; data?: string };
export type RedditSaysAction = SubmitAnswerAction | GuessingAction;

/** A survey answer with its point value and reveal state. */
export interface Answer {
  text: string;
  points: number;
  revealed: boolean;
}

export class RedditSaysReactState extends GameState {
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

  /** Community-sourced question: players submit answers for tomorrow's puzzle */
  tomorrowQuestion = "";
  /** Whether this player has submitted their answer for tomorrow's puzzle */
  hasSubmittedTomorrow = false;
}

export interface RedditSaysClientState {
  phase: "submitAnswer" | "guessing";
  question: string;
  tomorrowQuestion: string;
  hasSubmittedTomorrow: boolean;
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
