import { StartScreen } from "@fifth-door/loom-renderer";
import { AlertTriangle, Bot, Copy, Loader2, User, Users } from "lucide-react";
import React from "react";
import { Button } from "@/components/ui/button";
import { getRequestIdFromError } from "@/lib/api";
import type { PreMatchScreenType, PreviewLobbyPlayer } from "@/lib/preview-protocol";

export type { PreMatchScreenType };

interface PreMatchContentProps {
  /** Which pre-match screen to show */
  screen: PreMatchScreenType;
  /** Game title for start screen and lobby */
  gameTitle?: string;
  /** Description for start screen */
  description?: string;
  /** 1-3 short bullets describing core gameplay */
  quickRules?: string[];
  /** One-sentence win condition */
  winCondition?: string;
  /** Daily date for start screen */
  dailyDate?: string;
  /** Callback when user starts/retries */
  onAction: () => void;
  /** Error object (for extracting request ID) - used in error screen */
  error?: unknown;
  /** Pre-extracted error message - used in error screen */
  errorMessage?: string;
  /** Pre-extracted request ID - used in error screen */
  requestId?: string;
  /** Players in lobby - used in lobby screen */
  lobbyPlayers?: PreviewLobbyPlayer[];
  /** Whether to show "Invite Friends" button on start screen */
  showLobbyButton?: boolean;
  /** Callback when user taps "Invite Friends" */
  onLobbyOpen?: () => void;
  /** Callback when user taps "Leaderboard" */
  onLeaderboardOpen?: () => void;
  /** Callback when user taps "Challenge Friends" */
  onChallengeFriends?: () => void;
  /** CSS class for title animation */
  titleAnimationClass?: string;
  /** CSS class for play button animation */
  buttonAnimationClass?: string;
}

/**
 * Unified pre-match content renderer.
 * Single source of truth for all pre-match screens to ensure consistency
 * between direct rendering (GamePlayer) and iframe preview.
 */
export function PreMatchContent({
  screen,
  gameTitle,
  description,
  quickRules,
  winCondition,
  dailyDate,
  onAction,
  error,
  errorMessage,
  requestId,
  lobbyPlayers,
  showLobbyButton,
  onLobbyOpen,
  onLeaderboardOpen,
  titleAnimationClass,
  buttonAnimationClass,
  onChallengeFriends,
}: PreMatchContentProps) {
  switch (screen) {
    case "start":
      return (
        <StartScreen
          title={gameTitle}
          description={description}
          quickRules={quickRules}
          winCondition={winCondition}
          dailyDate={dailyDate}
          onStart={onAction}
          showLobbyButton={showLobbyButton}
          onLobbyOpen={onLobbyOpen}
          onLeaderboardOpen={onLeaderboardOpen}
          onChallengeFriends={onChallengeFriends}
          titleAnimationClass={titleAnimationClass}
          buttonAnimationClass={buttonAnimationClass}
        />
      );
    case "loading":
      return <MatchLoadingScreen />;
    case "error":
      return (
        <MatchErrorScreen
          error={error}
          errorMessage={errorMessage}
          requestId={requestId}
          onRetry={onAction}
        />
      );
    case "lobby":
      return (
        <LobbyWaitingScreen
          gameTitle={gameTitle}
          players={lobbyPlayers ?? []}
          onOpenLobby={onLobbyOpen}
        />
      );
  }
}

const LOADING_MESSAGES = [
  "Convincing the pieces they're ready...",
  "Teaching the cards some new tricks...",
  "Asking the dice nicely...",
  "Practicing our poker face...",
  "Hiding the rule book...",
  "Pretending we read the instructions...",
  "Calculating your odds (they're good, trust us)...",
  "Rolling a d20 for vibes...",
  "Flipping tables preemptively...",
  "Blaming lag in advance...",
  "Stretching our clicking finger...",
  "Dusting off the victory confetti...",
  "Rehearsing victory dances...",
  "Preparing excuses for losing...",
  "Shaking the magic 8-ball...",
  "Summoning beginner's luck...",
  "Confusing the tutorial skip button...",
  "Warming up the undo button...",
  "Inflating the fun balloon...",
  "Consulting ancient game theory...",
];

/**
 * Loading screen shown while match is being created.
 */
export function MatchLoadingScreen() {
  const loadingMessage = React.useMemo(
    () => LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)],
    [],
  );

  return (
    <div className="h-full flex items-center justify-center p-6 overflow-hidden">
      <div className="w-full max-w-sm bg-white rounded-2xl p-8 shadow-xl">
        <div className="text-center space-y-6">
          <div className="flex justify-center">
            <Loader2 className="w-16 h-16 animate-spin" style={{ color: "var(--game-primary)" }} />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-heading font-semibold text-slate-800">Setting Up Match</h2>
            <p className="text-sm text-slate-500">{loadingMessage}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface MatchErrorScreenProps {
  /** Error object (for extracting request ID) - mutually exclusive with errorMessage */
  error?: unknown;
  /** Pre-extracted error message - mutually exclusive with error */
  errorMessage?: string;
  /** Pre-extracted request ID (when using errorMessage) */
  requestId?: string;
  /** Callback when user clicks retry */
  onRetry: () => void;
}

/**
 * Error screen shown when match fails to start.
 * Supports two modes:
 * - Pass `error` object: will extract message and request ID automatically
 * - Pass `errorMessage` and optional `requestId`: for pre-extracted values
 */
export function MatchErrorScreen({
  error,
  errorMessage,
  requestId: providedRequestId,
  onRetry,
}: MatchErrorScreenProps) {
  const [copied, setCopied] = React.useState(false);

  // Extract request ID and message from error object if provided
  const requestId = error ? getRequestIdFromError(error) : providedRequestId;
  const displayMessage = error
    ? error instanceof Error
      ? error.message
      : "Failed to start match"
    : (errorMessage ?? "Something went wrong");

  const handleCopyRequestId = async () => {
    if (requestId) {
      await navigator.clipboard.writeText(requestId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="h-full flex items-center justify-center p-6 overflow-hidden">
      <div className="w-full max-w-md bg-white rounded-2xl p-8 shadow-xl">
        <div className="text-center space-y-5">
          <div className="flex justify-center">
            <AlertTriangle className="w-16 h-16 text-amber-500" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-heading font-semibold text-slate-800">
              You've Drawn a Bad Card
            </h2>
            <p className="text-sm text-slate-500">
              Something went wrong while setting up the match.
            </p>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-lg p-3">
            <p className="text-sm text-red-700 font-mono break-all">{displayMessage}</p>
          </div>

          {requestId && (
            <div className="bg-slate-50 rounded-lg p-3 space-y-1">
              <p className="text-xs text-slate-500">Error Reference:</p>
              <div className="flex items-center justify-center gap-2">
                <code className="text-xs font-mono bg-white px-2 py-1 rounded border border-slate-200 text-slate-700">
                  {requestId}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleCopyRequestId}
                  className="size-7 hover:bg-slate-200"
                >
                  <Copy
                    className={`w-4 h-4 ${copied ? "text-green-600" : "text-muted-foreground"}`}
                  />
                </Button>
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="default"
            size="lg"
            onClick={onRetry}
            className="w-full rounded-xl font-heading text-lg text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--game-button)" }}
          >
            Try Again
          </Button>
        </div>
      </div>
    </div>
  );
}

interface LobbyWaitingScreenProps {
  gameTitle?: string;
  players: PreviewLobbyPlayer[];
  /** Callback to re-open the lobby bottom sheet */
  onOpenLobby?: () => void;
}

/**
 * Lobby waiting screen shown while waiting for host to start the game.
 */
export function LobbyWaitingScreen({ gameTitle, players, onOpenLobby }: LobbyWaitingScreenProps) {
  const content = (
    <div className="w-full max-w-sm bg-white rounded-2xl p-8 shadow-xl">
      <div className="text-center space-y-6">
        <div className="flex justify-center">
          <Users className="w-16 h-16" style={{ color: "var(--game-primary)" }} />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-heading font-semibold text-slate-800">
            {gameTitle ?? "Game"}
          </h2>
          <p className="text-sm text-slate-500">Waiting for host to start the game...</p>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Players in Lobby
          </p>
          <div className="space-y-1">
            {players.map((player) => (
              <div
                key={player.id}
                className="flex items-center justify-center gap-2 px-3 py-2 bg-slate-50 rounded-lg"
              >
                {player.playerType === "bot" ? (
                  <Bot className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <User className="w-4 h-4 text-muted-foreground" />
                )}
                <span className="text-sm text-slate-700">
                  {player.username || player.botUsername || `Player ${player.playerSlot}`}
                </span>
                {player.playerType === "bot" && (
                  <span className="text-xs bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                    AI
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {onOpenLobby ? (
          <Button
            type="button"
            variant="default"
            size="default"
            onClick={onOpenLobby}
            className="w-full rounded-xl text-sm text-white"
            style={{ backgroundColor: "var(--game-button)" }}
          >
            View Lobby
          </Button>
        ) : (
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">Waiting...</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: "var(--game-header)" }}>
      <div className="flex-1 flex items-center justify-center p-6 overflow-hidden">{content}</div>
    </div>
  );
}
