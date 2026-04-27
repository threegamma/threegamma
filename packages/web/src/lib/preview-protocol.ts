import type { PlayerResult, SerializedGameState } from "@fifth-door/loom";
import type { GameEvent } from "@fifth-door/loom-events";
import type { GameDescription } from "@fifth-door/schemas";

/** Lobby player info for waiting screen */
export interface PreviewLobbyPlayer {
  id: number;
  playerSlot: number;
  playerType: "human" | "bot" | "local";
  username: string | null;
  botUsername: string | null;
}

/** Pre-match screen types */
export type PreMatchScreenType = "start" | "loading" | "error" | "lobby";

/** Pre-match screen configuration */
export interface PreMatchScreen {
  screen: PreMatchScreenType;
  gameTitle?: string;
  /** For start screen */
  description?: string;
  quickRules?: string[];
  winCondition?: string;
  dailyDate?: string;
  /** For error screen */
  errorMessage?: string;
  requestId?: string;
  /** For lobby screen */
  lobbyPlayers?: PreviewLobbyPlayer[];
  /** Game description for rules modal */
  gameDescription?: GameDescription | null;
  /** Whether to show "Invite Friends" button on start screen */
  showLobbyButton?: boolean;
  /** Leaderboard data for standalone leaderboard access */
  leaderboard?: {
    gameId: number;
    gameTitle: string;
    leaderboardMode: string;
    date?: string;
  };
  /** CSS class for title animation on start screen */
  titleAnimationClass?: string;
  /** CSS class for play button animation on start screen */
  buttonAnimationClass?: string;
}

/** Messages sent from parent (GamePlayer) to iframe (preview game route) */
export type ParentToIframeMessage =
  | {
      type: "SET_STATE";
      gameState: SerializedGameState | null;
      playerId: number;
      playerNames: Record<number, string>;
      isLoading: boolean;
      isGameComplete: boolean;
      gameResults?: PlayerResult[];
      assetMap: Record<string, string>;
      /** Game title for the header */
      gameTitle?: string;
      /** Game description for rules modal */
      gameDescription?: GameDescription | null;
      /** Whether tutorial mode is active */
      tutorialMode?: boolean;
      /** Final timer value in seconds (from match_results.game_timer_accumulated) */
      finalTimerSeconds?: number;
      /** Leaderboard props for victory screen */
      leaderboard?: {
        gameId: number;
        gameTitle: string;
        leaderboardMode: string;
        date?: string;
      };
      actionOverlay?: {
        visible: boolean;
        message?: string | null;
        error?: string | null;
      };
    }
  | { type: "SET_EVENTS"; events: GameEvent[] }
  | { type: "REQUEST_SCREENSHOT" }
  | { type: "SET_PRE_MATCH"; preMatch: PreMatchScreen };

/** Messages sent from iframe (preview game route) to parent (GamePlayer) */
export type IframeToParentMessage =
  | { type: "READY" }
  | { type: "ACTION"; actionName: string; data?: unknown }
  | { type: "SCREENSHOT_RESULT"; dataUrl: string }
  | { type: "RESTART_REQUESTED" }
  | { type: "TUTORIAL_MODE_CHANGE"; enabled: boolean }
  | { type: "RESIGN" }
  | { type: "LOBBY_REQUESTED" }
  | { type: "ACTION_OVERLAY_RETRY" }
  | { type: "ACTION_OVERLAY_DISMISS_ERROR" };

/** Type guard for parent-to-iframe messages */
export function isParentToIframeMessage(data: unknown): data is ParentToIframeMessage {
  if (typeof data !== "object" || data === null) return false;
  const msg = data as { type?: string };
  return (
    msg.type === "SET_STATE" ||
    msg.type === "SET_EVENTS" ||
    msg.type === "REQUEST_SCREENSHOT" ||
    msg.type === "SET_PRE_MATCH"
  );
}

/** Type guard for iframe-to-parent messages */
export function isIframeToParentMessage(data: unknown): data is IframeToParentMessage {
  if (typeof data !== "object" || data === null) return false;
  const msg = data as { type?: string };
  return (
    msg.type === "READY" ||
    msg.type === "ACTION" ||
    msg.type === "SCREENSHOT_RESULT" ||
    msg.type === "RESTART_REQUESTED" ||
    msg.type === "TUTORIAL_MODE_CHANGE" ||
    msg.type === "RESIGN" ||
    msg.type === "LOBBY_REQUESTED" ||
    msg.type === "ACTION_OVERLAY_RETRY" ||
    msg.type === "ACTION_OVERLAY_DISMISS_ERROR"
  );
}
