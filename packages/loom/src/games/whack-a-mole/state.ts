import { GameState, type Player } from "../../sdk";

export interface ActiveMole {
  id: number;
  hole: number;
  appearedAt: number;
  durationMs: number;
}

export class WhackAMoleState extends GameState {
  players: Player[] = [];
  score = 0;
  misses = 0;
  whacks = 0;
  streak = 0;
  gameStartedAt: number | null = null;
  timerDurationSeconds = 45;
  moles: ActiveMole[] = [];
  nextMoleId = 1;
}

export type WhackAMoleAction =
  | { name: "whack"; data: { hole: number; moleId: number } }
  | { name: "mole_missed"; data: { moleId: number } }
  | { name: "endGame" };

export interface WhackAMoleClientState {
  score: number;
  misses: number;
  whacks: number;
  streak: number;
  gameStartedAt: number | null;
  timerDurationSeconds: number;
  moles: ActiveMole[];
}
