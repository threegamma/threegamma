import { GameState, type IconKey, type Player } from "../../sdk";

export type MemoryMatchAction = { name: "flip"; data: string };

export interface TileData {
  id: string;
  symbol: IconKey;
  matched: boolean;
}

export class MemoryMatchState extends GameState {
  players: Player[] = [];
  tiles: TileData[] = [];
  /** IDs of currently face-up tiles (0–2 at a time) */
  flippedIds: string[] = [];
  moves: number = 0;
  matchedPairs: number = 0;
  totalPairs: number = 8;
  /** Puzzle start time; fewer moves and faster completion yield better scores */
  timerStartedAt: number = 0;
}

/** Client state with tile symbols hidden (null) unless the tile is flipped or matched. */
export interface MemoryClientState {
  tiles: Array<{
    id: string;
    symbol: IconKey | null;
    matched: boolean;
    flipped: boolean;
  }>;
  moves: number;
  matchedPairs: number;
  totalPairs: number;
  timerStartedAt: number;
}
