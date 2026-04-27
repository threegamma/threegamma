export type UserSettings = {
  showInLeaderboard?: boolean;
};

export type StartScreenConfig = {
  titleAnimation?: string;
  buttonAnimation?: string;
};

export type InitResponse = {
  type: "init";
  postId: string;
  username: string;
  userId: string | null;
  gameSlug: string | null;
  gameVersionId: number | null;
  gameTitle: string | null;
  subtitle: string | null;
  coverImageUrl: string | null;
  gameRules: {
    overview: string;
    goal: string;
    gameplay: string[];
    end: string;
  } | null;
  backgroundColor: string | null;
  foregroundColor: string | null;
  startScreenConfig: StartScreenConfig | null;
  showVictoryScreen?: boolean;
  userSettings?: UserSettings;
};

export type ExecuteActionRequest = {
  actionName: string;
  params: Record<string, unknown>;
  matchId?: number;
  playerId?: number;
};

export type ExecuteActionResponse = {
  success: boolean;
  message?: string;
  gameState?: unknown;
  actions?: unknown[];
  layout?: unknown;
  matchId?: number;
  playerId?: number;
};


export type PlayerResult = {
  playerId: number;
  outcome: "win" | "lose" | "draw";
  score?: number;
  rank?: number;
};

export type LoomInput = {
  id: string;
  type: string;
  [key: string]: unknown;
};

export type ActiveMatchResponse = {
  gameState: unknown;
  actions: unknown[];
  layout?: unknown | undefined;
  matchId: number;
  playerId: number;
  gameVersionId?: number | undefined;
  // Loom-specific fields
  engine?: "forge" | "loom" | undefined;
  inputs?: LoomInput[] | undefined;
  playerNames?: Record<number, string> | undefined;
  theme?: GameTheme | undefined;
  isGameComplete?: boolean | undefined;
  gameResults?: PlayerResult[] | undefined;
  /** Final timer value in seconds (from match_results.game_timer_accumulated) */
  gameTimerAccumulated?: number | null | undefined;
  /** Target date for daily games (from match game_parameters) */
  targetDate?: string | undefined;
};

export type MatchEvent = {
  type: string;
  data: Record<string, unknown>;
  matchId: number;
  timestamp: string;
};

export type GameStatsResponse = {
  recentPlayers: Array<{
    id: string;
    username: string | null;
    avatarDataUrl: string | null;
  }>;
  weeklyPlayerCount: number;
  topPlayer: {
    username: string | null;
    avatarDataUrl: string | null;
    score: number;
  } | null;
};
