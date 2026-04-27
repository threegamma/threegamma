import { GameState, type Player } from "../../sdk";

export type BelowDeckFeudAction =
  | { name: "guess"; data?: string }
  | { name: "nextRound" }
  | { name: "timeUp" }
  | { name: "submitContribution"; data?: string }
  | { name: "finishGame" };

export interface Answer {
  text: string;
  points: number;
  revealed: boolean;
  rank: number;
}

export interface Round {
  question: string;
  answers: Answer[];
  difficulty: "easy" | "medium" | "hard";
}

export class BelowDeckFeudState extends GameState {
  players: Player[] = [];

  currentRound = 1;
  totalRounds = 1;
  rounds: Round[] = [];

  question = "";
  answers: Answer[] = [];
  strikes = 0;
  maxStrikes = 3;
  roundComplete = false;
  roundScore = 0;

  timerStartedAt: number | null = null;
  timerDuration = 30;

  totalScore = 0;

  gameComplete = false;

  tomorrowQuestion = "";
  tomorrowDate = "";
  hasContributed = false;
  contributionSubmitted = false;
}

export interface BelowDeckFeudClientState {
  currentRound: number;
  totalRounds: number;
  question: string;
  answers: Array<{
    rank: number;
    text: string;
    points: number;
    revealed: boolean;
  }>;
  strikes: number;
  maxStrikes: number;
  roundComplete: boolean;
  roundScore: number;
  totalScore: number;
  timerStartedAt: number | null;
  timerDuration: number;
  gameComplete: boolean;
  allAnswersRevealed: boolean;
  unrevealedCount: number;
  tomorrowQuestion: string;
  tomorrowDate: string;
  hasContributed: boolean;
  contributionSubmitted: boolean;
}
