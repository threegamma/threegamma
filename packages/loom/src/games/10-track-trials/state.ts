import { GameState, type Player } from "../../sdk";

/** Per-round score breakdown from the AI judge */
export interface ScoreBreakdown {
  clarity: number;
  creativity: number;
  emotionVibe: number;
  structure: number;
  total: number;
  commentary: string;
}

/** A submitted track in the album */
export interface Track {
  round: number;
  title: string;
  theme: string;
  prompt: string;
  verse1: string;
  preChorus: string;
  chorus: string;
  score: ScoreBreakdown | null;
  submittedAt: number | null;
}

/** Round theme content from the content service */
export interface RoundTheme {
  round: number;
  theme: string;
  prompt: string;
}

/** Leaderboard entry for a single track */
export interface TrackLeaderboardEntry {
  playerId: number;
  username: string;
  songTitle: string;
  score: number;
}

/** Leaderboard entry for album totals */
export interface AlbumLeaderboardEntry {
  playerId: number;
  username: string;
  albumName: string;
  totalScore: number;
}

/** Track leaderboard data for a single round */
export interface TrackLeaderboard {
  entries: TrackLeaderboardEntry[];
}

/** Album leaderboard data for a season */
export interface AlbumLeaderboard {
  entries: AlbumLeaderboardEntry[];
}

/** Season configuration stored in content service */
export interface SeasonConfig {
  seasonNumber: number;
  seasonName: string;
  startDate: string; // YYYY-MM-DD format
  roundIntervalDays: number; // Days between rounds (e.g., 2)
  totalRounds: number;
}

/** Player's album data stored in player content */
export interface AlbumProgress {
  seasonId: string;
  seasonNumber: number;
  tracks: {
    round: number;
    title: string;
    theme: string;
    prompt: string;
    verse1: string;
    preChorus: string;
    chorus: string;
    score: ScoreBreakdown | null;
    submittedAt: number | null;
  }[];
  albumName: string | null;
  completedAt: number | null;
}

/** Award tier thresholds */
export interface AwardTier {
  minScore: number;
  maxScore: number;
  badge: string;
  name: string;
}

// Action types
export type SelectRoundAction = { name: "select_round"; data?: number };
export type SubmitSongAction = {
  name: "submit_song";
  data?: { title: string; verse1: string; preChorus: string; chorus: string };
};
export type NameAlbumAction = { name: "name_album"; data?: string };
export type RenameAlbumAction = { name: "rename_album"; data?: string };
export type FinishAlbumAction = { name: "finish_album" };
export type BackToTracklistAction = { name: "back_to_tracklist" };
export type SongwriterIdolAction =
  | SelectRoundAction
  | SubmitSongAction
  | NameAlbumAction
  | RenameAlbumAction
  | FinishAlbumAction
  | BackToTracklistAction;

/** Season content that defines a season's rounds */
export interface SeasonContent {
  seasonNumber: number;
  seasonName: string;
  startDate: string; // YYYY-MM-DD format
  rounds: RoundTheme[];
}

/** Active season pointer */
export interface ActiveSeasonPointer {
  seasonId: string; // e.g., "season_1"
}

/** Server-side game state */
export class SongwriterIdolState extends GameState {
  players: Player[] = [];

  /** Season configuration */
  seasonId = ""; // Key for the season content
  seasonNumber = 1;
  seasonName = "Season 1";
  seasonStartDate = ""; // YYYY-MM-DD

  /** Total rounds in season */
  totalRounds = 10;

  /** Current date string for display */
  todayDate = "";

  /** Current unlocked round (calculated from date) */
  currentUnlockedRound = 1;

  /** Days since season start */
  seasonDay = 1;

  /** All loaded round themes */
  roundThemes: RoundTheme[] = [];

  /** Player's submitted tracks across the season (loaded from playerContent) */
  tracks: Track[] = [];

  /** The round the player is currently writing for (null = viewing tracklist) */
  activeWritingRound: number | null = null;

  /** Current round's theme (for active writing) */
  currentTheme = "";

  /** Current round's prompt (for active writing) */
  currentPrompt = "";

  /** The score from the most recent submission (for immediate display) */
  latestScore: ScoreBreakdown | null = null;

  /** Album name (set after all 10 rounds complete) */
  albumName: string | null = null;

  /** Track leaderboards for each round (keyed by round number) */
  trackLeaderboards: Map<number, TrackLeaderboard> = new Map();

  /** Album leaderboard for the season */
  albumLeaderboard: AlbumLeaderboard = { entries: [] };

  /** Award tiers configuration */
  awardTiers: AwardTier[] = [
    { minScore: 90, maxScore: 100, badge: "badge-platinum", name: "Platinum Artist" },
    { minScore: 75, maxScore: 89.9, badge: "badge-gold", name: "Gold Artist" },
    { minScore: 60, maxScore: 74.9, badge: "badge-silver", name: "Silver Artist" },
    { minScore: 0, maxScore: 59.9, badge: "badge-rising-star", name: "Rising Star" },
  ];
}

/** Client-visible state */
export interface SongwriterIdolClientState {
  seasonId: string;
  seasonName: string;
  seasonDay: number;
  currentUnlockedRound: number;
  totalRounds: number;
  roundThemes: RoundTheme[];
  tracks: Track[];
  completedRounds: number[];
  availableRounds: number[];
  activeWritingRound: number | null;
  currentTheme: string;
  currentPrompt: string;
  latestScore: ScoreBreakdown | null;
  cumulativeScore: number;
  albumName: string | null;
  canNameAlbum: boolean;
  canFinish: boolean;
  earnedBadge: { badge: string; name: string } | null;
  /** Track leaderboards by round number */
  trackLeaderboards: Record<number, TrackLeaderboard>;
  /** Album leaderboard for completed albums */
  albumLeaderboard: AlbumLeaderboard;
}
