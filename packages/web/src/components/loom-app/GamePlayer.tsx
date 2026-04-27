import type { AvailableAction, GameColors, PlayerTappedData } from "@fifth-door/loom";
import type { GameEvent } from "@fifth-door/loom-events";
import {
  DEVICE_PRESETS,
  type DevicePreset,
  GameMenuDrawer,
  PlayerDrawer,
  type PlayerResult,
  VictoryScreen,
} from "@fifth-door/loom-renderer";
import type { GameDescription, StartScreenConfig } from "@fifth-door/schemas";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check, Flag, GraduationCap, Link2, RotateCcw, Trophy, Users, X } from "lucide-react";
import React from "react";
import { LeaderboardPage } from "@/components/LeaderboardPage";
import { RulesModal } from "@/components/loom-app/RulesModal";
import { Button } from "@/components/ui/button";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { useBotPlay } from "@/hooks/useBotPlay";
import { useEnsureLaunchUser } from "@/hooks/useEnsureLaunchUser";
import type { MatchPlayer } from "@/hooks/useLobbyMatchStart";
import { useLobbyMatchStart } from "@/hooks/useLobbyMatchStart";
import { type MatchLifecycle, useMatchLifecycle } from "@/hooks/useMatchLifecycle";
import { type SSEEvent, type SSEStream, useSSEConnection } from "@/hooks/useSSEConnection";
import { orpc, orpcClient } from "@/lib/api";
import { useSession } from "@/lib/auth";
import { copyChallengeLinkToClipboard } from "@/lib/challenge";
import type { InspectedElement } from "@/lib/element-inspector";
import { getApiUrl } from "@/lib/env";
import {
  clearLaunchUserLimitBlock,
  hasLaunchUserLimitBlock,
  setLaunchUserLimitBlock,
} from "@/lib/launchUserLimit";
import { logger } from "@/lib/logger";
import { isLaunchUser } from "@/lib/routeConfig";
import { useMatchStateStore } from "@/stores/matchStateStore";
import { useAppShell } from "./AppShellContext";
import { LobbyBottomSheet } from "./LobbyBottomSheet";
import { MobileNavSheet } from "./MobileNavSheet";
import type { BrowserType } from "./PhoneFrame";
import { PhoneFrame } from "./PhoneFrame";
import { PreMatchContent, type PreMatchScreenType } from "./PreMatchScreens";
import { PreviousDaysInline } from "./PreviousDaysInline";
import { ToggleButton } from "./primitives";
import { IframeReactGameRenderer } from "./ReactGameRenderer";
import { ReportGameModal } from "./ReportGameModal";
import { PreviewControlsToolbar } from "./studio/PreviewControlsToolbar";
import type { AgentTestState } from "./studio/types";

// Module-level variable to persist tutorial mode across route changes.
// Survives client-side navigation, cleared on page refresh.
let pendingTutorialMode = false;

/** CSS custom properties for game color tokens */
function getGameColorStyles(colors: GameColors | null): React.CSSProperties | undefined {
  if (!colors) return undefined;
  return {
    "--game-primary": colors.primary,
    "--game-header": colors.header,
    "--game-button": colors.button,
    "--game-text-on-primary": colors.textOnPrimary,
  } as React.CSSProperties;
}

/** State exposed for rendering game controls externally (e.g., in parent's drawer) */
export interface GameControlsState {
  gameId?: number;
  matchId: number | null;
  players: MatchPlayer[];
  viewingPlayer: number;
  onPlayerSwitch: (slot: number) => void;
  onRestart: () => void;
  tutorialMode: boolean;
  onTutorialModeChange: (enabled: boolean) => void;
  isGameComplete?: boolean;
}

import type { ExistingMatchData } from "@/lib/match";

/** Configuration for studio mode (auto-start, preview match, inspector, etc.) */
export interface StudioConfig {
  /** Target date for playtesting daily games (YYYY-MM-DD) */
  targetDate?: string;
  /** Increment to force bundle re-fetch */
  bundleRefreshTrigger?: number;
  /** Agent test state for visual playback overlay */
  agentTestState?: AgentTestState | null;
  /** Callback to reset play data (shows button if provided) */
  onResetPlayData?: () => void;
  /** Callback when element is inspected */
  onElementInspected?: (element: InspectedElement) => void;
  /** Callback when a new match starts */
  onMatchStart?: () => void;
  /** Show start screen instead of auto-starting. Also disables URL updates and lobby. */
  showStartScreen?: boolean;
  /** Asset URL overrides from SSE, merged on top of lifecycle assetMap */
  assetOverrides?: Record<string, string>;
  /** Current game build status — auto-start is blocked unless "built" or "published" */
  gameStatus?: string;
  /** Version preview: load a specific version's game instead of the active one */
  previewGameVersionId?: number | null;
  /** Version history panel toggle */
  versionHistoryOpen?: boolean;
  onToggleVersionHistory?: () => void;
  /** Admin-only: callback to refresh the sandbox */
  onRefreshSandbox?: () => void;
  /** Admin-only: whether sandbox is currently being refreshed */
  isRefreshingSandbox?: boolean;
}

interface GamePlayerProps {
  gameId?: number;
  slug?: string;
  gameTitle?: string;
  leaderboardMode?: string | null;
  isDaily?: boolean;
  showVictoryScreen?: boolean;
  minPlayers?: number;
  maxPlayers?: number;
  playerCount?: number;
  subtitle?: string;
  gameDescription?: GameDescription | null;
  embedded?: boolean;
  phoneFrame?: boolean;
  onControlsReady?: (state: GameControlsState | null) => void;
  initialMatchId?: number;
  initialLobbyId?: number;
  lobbyPassword?: string;
  deviceWidth?: number;
  deviceHeight?: number;
  showBrowserChrome?: boolean;
  browserType?: BrowserType;
  /** Controlled tutorial mode (overrides internal state) */
  tutorialMode?: boolean;
  onTutorialModeChange?: (enabled: boolean) => void;
  existingMatch?: ExistingMatchData;
  /** Start screen configuration (animations) */
  startScreenConfig?: StartScreenConfig | null;
  /** Target date for playing a previous day's daily puzzle (YYYY-MM-DD) */
  targetDate?: string;

  /** Additional content rendered on the victory/win screen (e.g., "more games" links) */
  winScreenContent?: React.ReactNode;

  /** Pass to enable studio mode with auto-start, preview match, inspector, etc. */
  studioConfig?: StudioConfig;

  /** Content to render below the toolbar (studio embedded mode only) */
  belowToolbarSlot?: React.ReactNode;

  /** Content to render as a side panel alongside the game (studio embedded mode only) */
  sideSlot?: React.ReactNode;

  /** Auto-start match on mount (skip start screen) */
  autoStart?: boolean;

  /** Auto-open lobby sheet on mount */
  initialLobbyOpen?: boolean;
  /** Force start screen to render even if user has seen rules */
  alwaysShowStartScreen?: boolean;
  /** Player slots that should be bots (for example matches). If not provided, defaults to all non-player-1 slots. */
  botSlots?: number[];
  applyShellChrome?: boolean;
  /** Studio embedded on mobile: back control in the preview toolbar (e.g. exit fullscreen play). */
  studioMobileOnBack?: () => void;
}

// --- Small sub-components ---

interface PlayerSwitcherProps {
  players: MatchPlayer[];
  viewingPlayer: number;
  onSwitch: (slot: number) => void;
  onAfterSwitch?: () => void;
  size?: "sm" | "md";
}

function PlayerSwitcher({
  players,
  viewingPlayer,
  onSwitch,
  onAfterSwitch,
  size = "md",
}: PlayerSwitcherProps) {
  if (players.length === 0) return null;

  const handleClick = (slot: number) => {
    onSwitch(slot);
    onAfterSwitch?.();
  };

  return (
    <div className="flex flex-wrap gap-2">
      {players.map((player) => (
        <ToggleButton
          key={player.slot}
          isActive={viewingPlayer === player.slot}
          onClick={() => handleClick(player.slot)}
          size={size}
        >
          P{player.slot}
        </ToggleButton>
      ))}
    </div>
  );
}

interface GameControlsProps {
  state: GameControlsState;
  onAfterAction?: () => void;
  variant?: "drawer" | "toolbar";
  hideShare?: boolean;
  hideTutorialToggle?: boolean;
}

export function GameControls({
  state,
  onAfterAction,
  variant = "drawer",
  hideShare = false,
  hideTutorialToggle = false,
}: GameControlsProps) {
  const {
    gameId,
    players,
    viewingPlayer,
    onPlayerSwitch,
    onRestart,
    tutorialMode,
    onTutorialModeChange,
  } = state;
  const [copied, setCopied] = React.useState(false);

  const handlePlayerSwitch = (slot: number) => {
    onPlayerSwitch(slot);
    onAfterAction?.();
  };

  const handleRestart = () => {
    onRestart();
    onAfterAction?.();
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/discover/play/${gameId}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTutorialToggle = () => {
    onTutorialModeChange(!tutorialMode);
    onAfterAction?.();
  };

  if (variant === "toolbar") {
    return (
      <div className="flex flex-wrap items-center gap-2 md:gap-4">
        {players.length > 0 && (
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            <PlayerSwitcher
              players={players}
              viewingPlayer={viewingPlayer}
              onSwitch={onPlayerSwitch}
              size="sm"
            />
          </div>
        )}
        {!hideTutorialToggle && (
          <ToggleButton isActive={tutorialMode} onClick={handleTutorialToggle} size="sm">
            <span className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4" />
              Tutorial
            </span>
          </ToggleButton>
        )}
        <ToggleButton isActive={false} onClick={onRestart} size="sm">
          <span className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4" />
            Restart
          </span>
        </ToggleButton>
        <ToggleButton isActive={copied} onClick={handleCopyLink} size="sm">
          <span className="flex items-center gap-2">
            {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
            {copied ? "Copied!" : "Share"}
          </span>
        </ToggleButton>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {players.length > 1 && (
        <PlayerSwitcher
          players={players}
          viewingPlayer={viewingPlayer}
          onSwitch={handlePlayerSwitch}
        />
      )}
      <div className="flex gap-2">
        {!hideTutorialToggle && (
          <Button onClick={handleTutorialToggle} variant="secondary" className="flex-1">
            <GraduationCap className="w-4 h-4" />
            {tutorialMode ? "Tutorial On" : "Tutorial Off"}
          </Button>
        )}
        <Button onClick={handleRestart} variant="secondary" className="flex-1">
          <RotateCcw className="w-4 h-4" />
          Restart
        </Button>
        {!hideShare && (
          <Button onClick={handleCopyLink} variant="secondary" className="flex-1">
            {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
            {copied ? "Copied!" : "Share"}
          </Button>
        )}
      </div>
    </div>
  );
}

// --- Helpers ---

const ANIMATION_CLASS_MAP: Record<string, string> = {
  none: "",
  wiggle: "animate-wiggle",
  bounce: "animate-bounce",
  pulse: "animate-pulse",
  float: "animate-float",
  shake: "animate-shake",
  glow: "animate-glow",
  pop: "animate-pop",
};

function getAnimationClass(animation: string | undefined): string | undefined {
  if (!animation) return undefined;
  return ANIMATION_CLASS_MAP[animation];
}

function formatDailyDate(date: Date = new Date()): string {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function agentPlaytestGameState(
  observation: AgentTestState["observation"],
): Record<string, unknown> {
  return (observation.clientState ?? observation.state) as Record<string, unknown>;
}

function agentPlaytestActions(observation: AgentTestState["observation"]): AvailableAction[] {
  const raw = observation.actions;
  return Array.isArray(raw) ? (raw as AvailableAction[]) : [];
}

function agentPlaytestEvents(observation: AgentTestState["observation"]): GameEvent[] | undefined {
  const raw = observation.events;
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  return raw as GameEvent[];
}

function formatAgentObservationProgress(observation: AgentTestState["observation"]): string {
  if (observation.complete) return "Finished";
  const phase = observation.phase.trim();
  if (!phase) return "In play";
  const words = phase.replace(/_/g, " ");
  const titled = words.replace(/\b\w/g, (c) => c.toUpperCase());
  return titled.length > 32 ? `${titled.slice(0, 29)}…` : titled;
}

function formatAgentAction(agentTestState: AgentTestState | null): string {
  if (!agentTestState?.lastAction) return "Testing...";
  const action = agentTestState.lastAction;
  switch (action.type) {
    case "start":
      return "Starting test session...";
    case "action":
      return `P${action.playerId}: ${action.action.name}`;
    case "observe":
      return `P${action.playerId}: checking the board`;
    case "state_set":
      return "Setting game state...";
    case "rewind":
      return `Rewinding to turn ${action.turn}...`;
    default:
      return "Testing...";
  }
}

// --- Agent Testing Overlay ---

interface AgentTestingOverlayProps {
  currentAction: string;
  progressHint: string;
}

function AgentTestingOverlay({ currentAction, progressHint }: AgentTestingOverlayProps) {
  return (
    <div className="absolute inset-0 z-50 pointer-events-none">
      <div className="absolute inset-0 bg-linear-to-b from-violet-900/80 via-transparent to-violet-900/80" />
      <div className="absolute top-0 left-0 right-0 bg-linear-to-r from-violet-600 to-fuchsia-600 px-4 py-3 shadow-lg">
        <div className="flex items-center justify-center gap-3">
          <div className="flex gap-1">
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "0ms" }}
            />
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "150ms" }}
            />
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "300ms" }}
            />
          </div>
          <span className="text-white text-sm font-bold tracking-wide">
            🤖 AGENT IS PLAY TESTING
          </span>
          <div className="flex gap-1">
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "300ms" }}
            />
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "150ms" }}
            />
            <div
              className="w-2 h-2 rounded-full bg-white animate-bounce"
              style={{ animationDelay: "0ms" }}
            />
          </div>
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 bg-black/70 backdrop-blur-sm px-4 py-2">
        <div className="text-center">
          <p className="text-violet-300 text-[10px] uppercase tracking-wider font-medium">
            Current Action
          </p>
          <p className="text-white text-xs font-mono truncate">{currentAction}</p>
          <p className="text-violet-200/90 text-[11px] mt-0.5 truncate">{progressHint}</p>
        </div>
      </div>
    </div>
  );
}

const VICTORY_SCREEN_DELAY_MS = 800;

// --- Phase content (renders inside the frame) ---

interface PhaseContentProps {
  lifecycle: MatchLifecycle;
  gameTitle?: string;
  gameColors: GameColors | null;
  subtitle?: string;
  gameDescription?: GameDescription | null;
  isDaily?: boolean;
  showVictoryScreen?: boolean;
  maxPlayers?: number;
  animationProps: {
    titleAnimationClass?: string;
    buttonAnimationClass?: string;
  };
  targetDate?: string;
  onLobbyOpen: () => void;
  onChallengeFriends?: () => void;
  quickRules?: string[];
  winCondition?: string;
  showStartScreen?: boolean;
  onStart: () => void;
  onRestart: () => void;
  victoryChildren?: React.ReactNode;
  victoryFooter?: React.ReactNode;
  playerNames: Record<number, string>;
  bundleRefreshTrigger?: number;
  agentTestState?: AgentTestState | null;
  inspectMode?: boolean;
  onElementInspected?: (element: InspectedElement) => void;
  onGameColors?: (colors: GameColors) => void;
  onMenuOpen?: () => void;
  onPlayerTapped?: (player: PlayerTappedData) => void;
  onReportClick?: () => void;
  disableLobby?: boolean;
  assetOverrides?: Record<string, string>;
  tutorialMode?: boolean;
  victoryReady: boolean;
  victoryDismissed: boolean;
  onVictoryDismiss: () => void;
  onShowResults: () => void;
}

function PhaseContent({
  lifecycle,
  gameTitle,
  gameColors,
  subtitle,
  gameDescription,
  isDaily,
  showVictoryScreen = true,
  maxPlayers,
  targetDate: phaseTargetDate,
  animationProps,
  onLobbyOpen,
  onChallengeFriends,
  quickRules,
  winCondition,
  showStartScreen,
  onStart,
  onRestart,
  victoryChildren,
  victoryFooter,
  playerNames,
  bundleRefreshTrigger,
  agentTestState,
  inspectMode,
  onElementInspected,
  onGameColors,
  onMenuOpen,
  onPlayerTapped,
  onReportClick,
  disableLobby,
  assetOverrides,
  tutorialMode,
  victoryReady,
  victoryDismissed,
  onVictoryDismiss,
  onShowResults,
}: PhaseContentProps) {
  const mergedAssetMap = React.useMemo(() => {
    if (!assetOverrides || Object.keys(assetOverrides).length === 0) return lifecycle.assetMap;
    return new Map([...lifecycle.assetMap, ...Object.entries(assetOverrides)]);
  }, [lifecycle.assetMap, assetOverrides]);

  // Read events from store and clear after forwarding
  const storeEvents = useMatchStateStore((s) => s.events);
  const clearEvents = useMatchStateStore((s) => s.clearEvents);

  React.useEffect(() => {
    if (storeEvents.length > 0) {
      clearEvents();
    }
  }, [storeEvents, clearEvents]);

  const eventsToForward = storeEvents.length > 0 ? storeEvents : undefined;

  const iframeGameState = agentTestState
    ? agentPlaytestGameState(agentTestState.observation)
    : undefined;
  const iframeIsComplete = agentTestState ? agentTestState.observation.complete : undefined;
  const iframeResults = agentTestState
    ? ((agentTestState.observation.results as PlayerResult[] | undefined) ?? null)
    : lifecycle.gameResults;
  const iframeActions = agentTestState
    ? agentPlaytestActions(agentTestState.observation)
    : undefined;
  const iframeEvents = agentTestState
    ? agentPlaytestEvents(agentTestState.observation)
    : eventsToForward;

  const isVictoryVisible = !!(
    showVictoryScreen &&
    lifecycle.isGameComplete &&
    lifecycle.gameResults &&
    lifecycle.gameResults.length > 0 &&
    victoryReady &&
    !victoryDismissed
  );

  const { phase, matchId } = lifecycle;

  // Show PreMatch overlay when not yet playing, or when playing but bundle not yet mounted
  const showPreMatchOverlay = phase.type !== "playing" || !matchId;
  const preMatchScreen: PreMatchScreenType =
    phase.type === "starting" || (phase.type === "idle" && !showStartScreen)
      ? "loading"
      : phase.type === "error"
        ? "error"
        : "start";

  return (
    <div className="h-full w-full relative" style={getGameColorStyles(gameColors)}>
      {/* Always render the game container so iframe can load */}
      {matchId && (
        <div className={`h-full w-full ${agentTestState ? "pointer-events-none" : ""}`}>
          <div className="gameplay-nonselectable h-full w-full">
            <IframeReactGameRenderer
              matchId={matchId}
              viewerId={lifecycle.viewingPlayer}
              gameTitle={gameTitle}
              assetMap={mergedAssetMap}
              gameState={iframeGameState}
              isGameComplete={iframeIsComplete}
              results={iframeResults}
              events={iframeEvents}
              actions={iframeActions}
              omitStoreActionMeta={!!agentTestState}
              onAction={lifecycle.onAction}
              onGameColors={onGameColors}
              onMenuOpen={onMenuOpen}
              onPlayerTapped={onPlayerTapped}
              bundleRefreshTrigger={bundleRefreshTrigger}
              inspectMode={inspectMode}
              onElementInspected={onElementInspected}
              tutorialMode={tutorialMode}
              headerRightHidden={lifecycle.isGameComplete && victoryReady}
            />
          </div>
        </div>
      )}

      {/* PreMatch overlay - covers everything until game is ready */}
      {showPreMatchOverlay && (
        <div className="absolute inset-0 z-20" style={getGameColorStyles(gameColors)}>
          <PreMatchContent
            screen={preMatchScreen}
            gameTitle={gameTitle}
            description={subtitle || gameDescription?.goal}
            quickRules={quickRules}
            winCondition={winCondition}
            dailyDate={
              isDaily
                ? formatDailyDate(
                    phaseTargetDate ? new Date(`${phaseTargetDate}T12:00:00`) : undefined,
                  )
                : undefined
            }
            onAction={onStart}
            error={phase.type === "error" ? phase.error : undefined}
            showLobbyButton={!disableLobby && (maxPlayers ?? 1) > 1}
            onLobbyOpen={onLobbyOpen}
            onChallengeFriends={onChallengeFriends}
            {...animationProps}
          />
          {preMatchScreen === "start" && onReportClick && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReportClick}
              className="absolute bottom-4 right-4 z-10 gap-1.5 rounded-full bg-black/20 px-3 py-1.5 text-xs text-white/70 hover:bg-black/35 hover:text-white/90"
              aria-label="Report this game"
            >
              <Flag className="w-3 h-3" />
              Report
            </Button>
          )}
        </div>
      )}
      {agentTestState && (
        <AgentTestingOverlay
          currentAction={formatAgentAction(agentTestState)}
          progressHint={formatAgentObservationProgress(agentTestState.observation)}
        />
      )}
      {isVictoryVisible && lifecycle.gameResults && (
        <div className="absolute inset-0 z-50">
          <VictoryScreen
            results={lifecycle.gameResults}
            playerId={lifecycle.viewingPlayer}
            playerNames={playerNames}
            onRestart={onRestart}
            hidePlayAgain={isDaily}
            footer={victoryFooter}
          >
            {victoryChildren}
          </VictoryScreen>
        </div>
      )}
      {lifecycle.isGameComplete && victoryReady && (
        <button
          type="button"
          onClick={isVictoryVisible ? onVictoryDismiss : onShowResults}
          className="absolute top-0 right-0 z-51 w-11 h-11 mr-2 flex items-center justify-center mt-safe"
          aria-label={isVictoryVisible ? "Close" : "Show results"}
        >
          <span className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors">
            {isVictoryVisible ? (
              <X className="w-4 h-4 text-white" />
            ) : (
              <Trophy className="w-4 h-4 text-white" />
            )}
          </span>
        </button>
      )}
    </div>
  );
}

// --- Main component ---

export function GamePlayer({
  gameId,
  slug,
  gameTitle,
  leaderboardMode,
  isDaily = false,
  showVictoryScreen = true,
  minPlayers = 1,
  maxPlayers,
  playerCount,
  subtitle,
  gameDescription,
  embedded = false,
  phoneFrame = true,
  onControlsReady,
  initialMatchId,
  initialLobbyId,
  lobbyPassword,
  deviceWidth,
  deviceHeight,
  showBrowserChrome,
  browserType: browserTypeProp,
  tutorialMode: tutorialModeProp,
  onTutorialModeChange: onTutorialModeChangeProp,
  existingMatch,
  startScreenConfig,
  targetDate: targetDateProp,
  winScreenContent,
  studioConfig,
  belowToolbarSlot,
  sideSlot,
  autoStart = true,
  initialLobbyOpen,
  botSlots: botSlotsProp,
  alwaysShowStartScreen = false,
  applyShellChrome = true,
  studioMobileOnBack,
}: GamePlayerProps) {
  const { setHeaderColorOverride } = useAppShell();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isStudio = !!studioConfig;

  // Destructure studio config with defaults
  const {
    targetDate,
    bundleRefreshTrigger = 0,
    agentTestState,
    onResetPlayData,
    onElementInspected,
    onMatchStart,
    showStartScreen,
    assetOverrides,
    gameStatus,
    previewGameVersionId,
    versionHistoryOpen,
    onToggleVersionHistory,
    onRefreshSandbox,
    isRefreshingSandbox,
  } = studioConfig ?? {};

  const shouldRenderStartScreen = showStartScreen || alwaysShowStartScreen;

  // Studio's showStartScreen disables lobby; alwaysShowStartScreen only forces the start screen
  const disableLobby = showStartScreen;

  const stylesFetchKey = gameId ? `game/${gameId}` : slug ? `slug/${slug}` : null;

  // Initialize game colors synchronously from sessionStorage to eliminate flash.
  const [gameColors, setGameColors] = React.useState<GameColors | null>(() => {
    if (!stylesFetchKey) return null;
    try {
      const cached = sessionStorage.getItem(`loom:colors:${stylesFetchKey}`);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  // Ready immediately if we already have cached colors; otherwise wait for the CSS fetch.
  const [isHeaderColorReady, setIsChromeColorReady] = React.useState(() => {
    if (!stylesFetchKey) return true;
    try {
      return sessionStorage.getItem(`loom:colors:${stylesFetchKey}`) !== null;
    } catch {
      return false;
    }
  });

  // Capture the mount-time chrome color (from cache) to apply to the app shell immediately.
  const mountChromeColorRef = React.useRef(gameColors?.header);

  const handleGameColors = React.useCallback(
    (colors: GameColors) => {
      setGameColors(colors);
      if (!embedded && applyShellChrome) setHeaderColorOverride(colors.header);
      if (stylesFetchKey) {
        try {
          sessionStorage.setItem(`loom:colors:${stylesFetchKey}`, JSON.stringify(colors));
        } catch {}
      }
    },
    [embedded, applyShellChrome, setHeaderColorOverride, stylesFetchKey],
  );

  React.useEffect(() => {
    if (!stylesFetchKey) return;
    const url = `${getApiUrl()}/api/loom/client-styles/${stylesFetchKey}`;
    fetch(url, { credentials: "include", cache: "no-store" })
      .then((res) => (res.ok ? res.text() : ""))
      .then((css) => {
        if (!css) return;
        const primaryMatch = css.match(/--game-primary:\s*(#[0-9a-fA-F]{3,8})/);
        const headerMatch = css.match(/--game-header:\s*(#[0-9a-fA-F]{3,8})/);
        const buttonMatch = css.match(/--game-button:\s*(#[0-9a-fA-F]{3,8})/);
        const textOnPrimaryMatch = css.match(/--game-text-on-primary:\s*(\w+|#[0-9a-fA-F]{3,8})/);
        const primary = primaryMatch?.[1] ?? "#074030";
        const header = headerMatch?.[1] ?? primary;
        const button = buttonMatch?.[1] ?? header;
        const textOnPrimary = textOnPrimaryMatch?.[1] ?? "white";
        handleGameColors({ primary, header, button, textOnPrimary });
      })
      .catch(() => {})
      .finally(() => setIsChromeColorReady(true));
  }, [stylesFetchKey, handleGameColors]);

  // Device frame dimensions (studio mode allows changing device)
  const defaultDevice = DEVICE_PRESETS.find((d) => d.name === "iPhone 16") ?? DEVICE_PRESETS[0];
  const [selectedDevice, setSelectedDevice] = React.useState<DevicePreset>(defaultDevice);
  const [browserType, setBrowserType] = React.useState<BrowserType>(browserTypeProp ?? "safari");
  const effectiveDeviceWidth = isStudio
    ? selectedDevice.width
    : (deviceWidth ?? defaultDevice.width);
  const effectiveDeviceHeight = isStudio
    ? selectedDevice.height
    : (deviceHeight ?? defaultDevice.height);
  const effectiveBrowserChrome = showBrowserChrome ?? !embedded;

  // Inspect mode (studio only)
  const [inspectMode, setInspectMode] = React.useState(false);

  // Internal player count state for studio mode (allows changing during active match)
  const [internalPlayerCount, setInternalPlayerCount] = React.useState(playerCount ?? minPlayers);
  // Track whether player count was explicitly set by user (vs synced from props)
  const [playerCountSetByUser, setPlayerCountSetByUser] = React.useState(false);

  // Sync internalPlayerCount with minPlayers prop when it changes (after session loads),
  // but only if the user hasn't manually changed it via the toolbar
  React.useEffect(() => {
    if (!playerCountSetByUser) {
      setInternalPlayerCount(playerCount ?? minPlayers);
    }
  }, [minPlayers, playerCount, playerCountSetByUser]);

  // Handler for when user changes player count via toolbar - marks it as user-set
  const handlePlayerCountChange = React.useCallback((count: number) => {
    setPlayerCountSetByUser(true);
    setInternalPlayerCount(count);
  }, []);

  const handleElementInspected = React.useCallback(
    (element: InspectedElement) => {
      setInspectMode(false);
      onElementInspected?.(element);
    },
    [onElementInspected],
  );

  // Mobile detection
  const [isMobile, setIsMobile] = React.useState(false);
  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Tutorial mode (controlled or internal)
  // Uses module-level variable to persist across route changes (dies on refresh)
  const [internalTutorialMode, setInternalTutorialMode] = React.useState(() => {
    const initial = pendingTutorialMode;
    pendingTutorialMode = false;
    return initial;
  });
  const tutorialMode = tutorialModeProp ?? internalTutorialMode;
  const setTutorialMode = onTutorialModeChangeProp ?? setInternalTutorialMode;

  // Auth - for guest play flow
  const { data: session } = useSession();
  const { ensureLaunchUser } = useEnsureLaunchUser();
  const { openAuthModal } = useAuthModal();
  const [autoStartBlocked, setAutoStartBlocked] = React.useState(false);

  React.useEffect(() => {
    if (session?.user && !isLaunchUser(session.user)) {
      clearLaunchUserLimitBlock();
      setAutoStartBlocked(false);
    }
  }, [session?.user]);

  // Lobby
  const { startLobbyMatch } = useLobbyMatchStart();
  const [isInLobby, setIsInLobby] = React.useState(!!initialLobbyId);
  const [isLobbySheetOpen, setIsLobbySheetOpen] = React.useState(
    !!initialLobbyId || !!initialLobbyOpen,
  );
  const matchStartingRef = React.useRef(false);

  // UI modals
  const [showRulesModal, setShowRulesModal] = React.useState(false);
  const [showMenuDrawer, setShowMenuDrawer] = React.useState(false);
  const [showPlayerDrawer, setShowPlayerDrawer] = React.useState(false);
  const [selectedPlayer, setSelectedPlayer] = React.useState<PlayerTappedData | null>(null);
  const [showReportModal, setShowReportModal] = React.useState(false);

  const [isNavSheetOpen, setIsNavSheetOpen] = React.useState(false);

  const quickRules = React.useMemo(
    () => (gameDescription?.gameplay ?? []).filter((step) => step.trim().length > 0).slice(0, 3),
    [gameDescription?.gameplay],
  );
  const winCondition = gameDescription?.end;

  // Daily stats (fetched on completion)
  const [_dailyStats, setDailyStats] = React.useState<unknown>(null);

  // Match lifecycle
  const startMatchFn = React.useCallback(async () => {
    if (!isStudio && hasLaunchUserLimitBlock() && (!session?.user || isLaunchUser(session.user))) {
      setAutoStartBlocked(true);
      openAuthModal();
      return null;
    }

    // For non-studio play, ensure user is authenticated (creates launch user if needed)
    if (!isStudio && !session?.user) {
      const success = await ensureLaunchUser();
      if (!success) {
        setAutoStartBlocked(true);
        openAuthModal();
        return null;
      }
    }

    const effectivePlayerCount = isStudio ? internalPlayerCount : (playerCount ?? minPlayers);

    try {
      // Prioritize gameId over slug - slug-only is for example/golden games
      if (gameId) {
        if (isStudio) {
          return await orpcClient.loom.startPreviewMatch({
            gameId,
            playerCount: effectivePlayerCount,
            targetDate,
            gameVersionId: previewGameVersionId ?? undefined,
          });
        }
        return await orpcClient.loom.startMatch({
          gameId,
          playerCount: effectivePlayerCount,
          targetDate: targetDateProp,
        });
      }
      if (slug) {
        return await orpcClient.loom.startExampleMatch({
          slug,
          playerCount: effectivePlayerCount,
          botSlots: botSlotsProp,
        });
      }
      throw new Error("Either gameId or slug must be provided");
    } catch (err) {
      // Check if this is a game limit error for launch users
      const errorData = (err as { data?: { code?: string } })?.data;
      if (errorData?.code === "LAUNCH_USER_GAME_LIMIT") {
        setLaunchUserLimitBlock();
        setAutoStartBlocked(true);
        openAuthModal();
        // Return null to indicate we handled this gracefully (no match started, but no error either)
        return null;
      }
      throw err;
    }
  }, [
    slug,
    gameId,
    minPlayers,
    playerCount,
    isStudio,
    internalPlayerCount,
    targetDate,
    targetDateProp,
    botSlotsProp,
    previewGameVersionId,
    session?.user,
    ensureLaunchUser,
    openAuthModal,
  ]);

  const handleMatchComplete = React.useCallback(() => {
    if (isDaily && gameId) {
      orpcClient.loom
        .getDailyStats({ gameId })
        .then((stats) => setDailyStats(stats))
        .catch((err) => logger.error("Failed to fetch daily stats", { error: err }));
      queryClient.invalidateQueries({
        queryKey: orpc.puzzles.previousDays.key(),
      });
    }
  }, [isDaily, gameId, queryClient]);

  const lifecycle = useMatchLifecycle({
    startMatchFn,
    existingMatch: existingMatch
      ? {
          matchId: existingMatch.matchId,
          userSlot: existingMatch.userSlot,
          players: existingMatch.players,
          gameId: existingMatch.gameId ?? undefined,
          gameVersionId: existingMatch.gameVersionId,
        }
      : undefined,
    onMatchComplete: handleMatchComplete,
    forceRevalidateAssets: isStudio,
  });

  // Victory screen state (after lifecycle so we can react to isGameComplete)
  const [victoryReady, setVictoryReady] = React.useState(false);
  const [victoryDismissed, setVictoryDismissed] = React.useState(false);

  React.useEffect(() => {
    if (lifecycle.isGameComplete) {
      setVictoryDismissed(false);
      const timer = setTimeout(() => setVictoryReady(true), VICTORY_SCREEN_DELAY_MS);
      return () => clearTimeout(timer);
    }
    setVictoryReady(false);
  }, [lifecycle.isGameComplete]);

  // Bot play controls (studio mode only)
  const botPlay = useBotPlay({
    matchId: isStudio ? lifecycle.matchId : null,
    enabled: isStudio && !!lifecycle.matchId,
  });

  const handleBotToggle = React.useCallback(
    (playerId: number, enabled: boolean) => {
      botPlay.setBotStatus(playerId, enabled);
    },
    [botPlay],
  );

  const autoStartRequestedRef = React.useRef(false);

  const requestStartMatch = React.useCallback(() => {
    if (autoStartRequestedRef.current) return;
    autoStartRequestedRef.current = true;
    lifecycle.startMatch();
  }, [lifecycle.startMatch]);

  React.useEffect(() => {
    if (lifecycle.phase.type !== "idle") {
      autoStartRequestedRef.current = false;
    }
  }, [lifecycle.phase.type]);

  const handleStartFromPreMatch = React.useCallback(() => {
    lifecycle.startMatch();
  }, [lifecycle.startMatch]);

  // Track whether URL has been updated for the current match
  const urlUpdatedForMatchRef = React.useRef<number | null>(null);

  // Update URL with matchId query param when a match starts from a discover play route
  React.useEffect(() => {
    if (isStudio) return;
    if (lifecycle.phase.type !== "playing" || !lifecycle.matchId) return;

    const currentPath = window.location.pathname;

    // Only update URL from /discover/play/ paths
    if (!currentPath.startsWith("/discover/play/")) return;

    // Only update once per match
    if (urlUpdatedForMatchRef.current === lifecycle.matchId) return;

    // Check if matchId is already in URL (e.g., from refresh)
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.get("matchId") === String(lifecycle.matchId)) {
      urlUpdatedForMatchRef.current = lifecycle.matchId;
      return;
    }

    urlUpdatedForMatchRef.current = lifecycle.matchId;

    // Update search params on current URL
    const url = new URL(window.location.href);
    url.searchParams.set("matchId", String(lifecycle.matchId));
    window.history.replaceState(window.history.state, "", url.toString());
  }, [lifecycle.phase.type, lifecycle.matchId, isStudio]);

  // Notify parent when match starts
  const prevMatchIdRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    if (lifecycle.matchId && lifecycle.matchId !== prevMatchIdRef.current) {
      prevMatchIdRef.current = lifecycle.matchId;
      onMatchStart?.();
    }
  }, [lifecycle.matchId, onMatchStart]);

  // Studio: Auto-start match on mount
  const isAgentTesting = !!agentTestState;

  // Studio: restart match when bundleRefreshTrigger changes (e.g. agent calls refreshPreview)
  // This resets phase to "idle", which triggers the auto-start below to fetch fresh assets.
  const prevBundleTriggerRef = React.useRef(bundleRefreshTrigger);
  React.useEffect(() => {
    if (bundleRefreshTrigger === prevBundleTriggerRef.current) return;
    prevBundleTriggerRef.current = bundleRefreshTrigger;
    if (isStudio) {
      lifecycle.restart();
    }
  }, [bundleRefreshTrigger, isStudio, lifecycle.restart]);

  React.useEffect(() => {
    if (autoStartBlocked) return;
    if (!isStudio || !gameId || isAgentTesting || showStartScreen) return;
    if (gameStatus !== "built" && gameStatus !== "published") return;
    if (lifecycle.phase.type === "idle") {
      requestStartMatch();
    }
  }, [
    isStudio,
    gameId,
    lifecycle.phase.type,
    requestStartMatch,
    showStartScreen,
    gameStatus,
    isAgentTesting,
    autoStartBlocked,
  ]);

  // Auto-start when navigating to a specific previous day's puzzle.
  // Also restarts if targetDate changes while already playing (e.g. picking
  // a different date from the previous-days sheet).
  const prevTargetDateRef = React.useRef(targetDateProp);
  React.useEffect(() => {
    if (autoStartBlocked) return;
    if (!autoStart) return;
    if (!targetDateProp || isStudio || !gameId) return;
    if (lifecycle.phase.type === "starting") return;
    const dateChanged = targetDateProp !== prevTargetDateRef.current;
    if (dateChanged) {
      prevTargetDateRef.current = targetDateProp;
    }
    if ((lifecycle.phase.type === "idle" || dateChanged) && !shouldRenderStartScreen) {
      requestStartMatch();
    }
  }, [
    autoStart,
    targetDateProp,
    isStudio,
    gameId,
    lifecycle.phase.type,
    requestStartMatch,
    shouldRenderStartScreen,
    autoStartBlocked,
  ]);

  // Default flow: if splash has already been seen for this rules signature, skip straight to match.
  React.useEffect(() => {
    if (autoStartBlocked) return;
    if (!autoStart) return;
    if (isStudio || shouldRenderStartScreen) return;
    if (targetDateProp) return;
    if (initialLobbyId || isInLobby || initialMatchId) return;
    if (lifecycle.phase.type === "idle") {
      requestStartMatch();
    }
  }, [
    autoStart,
    isStudio,
    shouldRenderStartScreen,
    targetDateProp,
    initialLobbyId,
    isInLobby,
    initialMatchId,
    lifecycle.phase.type,
    requestStartMatch,
    autoStartBlocked,
  ]);

  // Resolve gameId from match if not available (fallback for matches loaded via other paths)
  React.useEffect(() => {
    if (lifecycle.matchId && !lifecycle.resolvedGameId && !gameId) {
      orpcClient.matches
        .getById({ id: lifecycle.matchId })
        .then((match) => {
          if (match?.lobby?.game.gameId) {
            lifecycle.resolveGameId(match.lobby.game.gameId);
          }
        })
        .catch((err) => {
          logger.error("Failed to fetch match for gameId", {
            error: err,
            matchId: lifecycle.matchId,
          });
        });
    }
  }, [lifecycle.matchId, lifecycle.resolvedGameId, gameId, lifecycle.resolveGameId]);

  // Restart when playerCount prop changes during active match
  const prevPlayerCountRef = React.useRef(playerCount);
  React.useEffect(() => {
    if (playerCount !== prevPlayerCountRef.current) {
      prevPlayerCountRef.current = playerCount;
      if (lifecycle.matchId) {
        lifecycle.startMatch();
      }
    }
  }, [playerCount, lifecycle.matchId, lifecycle.startMatch]);

  // Restart when internal player count changes during active match (studio mode)
  const prevInternalPlayerCountRef = React.useRef(internalPlayerCount);
  React.useEffect(() => {
    if (internalPlayerCount !== prevInternalPlayerCountRef.current) {
      prevInternalPlayerCountRef.current = internalPlayerCount;
      if (isStudio && lifecycle.matchId) {
        lifecycle.startMatch();
      }
    }
  }, [internalPlayerCount, isStudio, lifecycle.matchId, lifecycle.startMatch]);

  // Restart when preview version changes (studio mode version history)
  const prevPreviewVersionRef = React.useRef(previewGameVersionId);
  React.useEffect(() => {
    if (previewGameVersionId !== prevPreviewVersionRef.current) {
      prevPreviewVersionRef.current = previewGameVersionId;
      if (isStudio && lifecycle.matchId) {
        lifecycle.startMatch();
      }
    }
  }, [previewGameVersionId, isStudio, lifecycle.matchId, lifecycle.startMatch]);

  // Apply cached chrome color to app shell on mount; clear on unmount.
  React.useEffect(() => {
    if (
      !embedded &&
      applyShellChrome &&
      mountChromeColorRef.current &&
      mountChromeColorRef.current !== "#074030"
    ) {
      setHeaderColorOverride(mountChromeColorRef.current);
    }
    return () => {
      if (applyShellChrome) {
        setHeaderColorOverride(null);
      }
    };
  }, [embedded, applyShellChrome, setHeaderColorOverride]);

  // --- Lobby handling ---

  const handleLobbyMatchStart = React.useCallback(
    async (newMatchId: number) => {
      if (matchStartingRef.current) return;
      matchStartingRef.current = true;
      setIsLobbySheetOpen(false);
      try {
        const result = await startLobbyMatch(newMatchId);
        if (result) {
          lifecycle.setActiveMatch({
            matchId: result.matchId,
            players: result.players,
            viewingPlayer: result.userSlot,
            gameId: result.gameId ?? undefined,
            gameVersionId: result.gameVersionId,
          });
          if (result.gameState) {
            useMatchStateStore.getState().update({
              gameState: result.gameState,
              stateHash: result.stateHash,
            });
          }
        }
      } catch (err) {
        logger.error("Failed to start lobby match", { error: err });
      }
    },
    [startLobbyMatch, lifecycle.setActiveMatch],
  );

  // Handle initial match ID from URL (e.g., from lobby start in header)
  React.useEffect(() => {
    if (initialMatchId && !lifecycle.matchId) {
      handleLobbyMatchStart(initialMatchId);
    }
  }, [initialMatchId, lifecycle.matchId, handleLobbyMatchStart]);

  // Fetch lobby on mount
  React.useEffect(() => {
    if (!initialLobbyId) return;
    const fetchLobby = async () => {
      try {
        const lobby = await orpcClient.lobbies.getById({
          id: initialLobbyId,
          password: lobbyPassword,
        });
        if (lobby) {
          setIsInLobby(true);
          if (lobby.matchId) {
            setIsInLobby(false);
            handleLobbyMatchStart(lobby.matchId);
          }
        }
      } catch (err) {
        logger.error("Failed to fetch lobby", { error: err });
      }
    };
    fetchLobby();
  }, [initialLobbyId, lobbyPassword, handleLobbyMatchStart]);

  // Lobby SSE
  const lobbySseStreamFactory = React.useCallback(
    () => orpcClient.lobbies.lobbyUpdates({ lobbyId: initialLobbyId! }) as SSEStream,
    [initialLobbyId],
  );

  const handleLobbySseEvent = React.useCallback(
    (event: SSEEvent) => {
      if (event.type === "match_started") {
        const data = event.data as { matchId: number };
        if (data.matchId) {
          setIsInLobby(false);
          handleLobbyMatchStart(data.matchId);
        }
      }
    },
    [handleLobbyMatchStart],
  );

  const handleLobbySseReconnect = React.useCallback(() => {
    if (initialLobbyId) {
      orpcClient.lobbies.getById({ id: initialLobbyId, password: lobbyPassword }).then((lobby) => {
        if (lobby?.matchId) {
          setIsInLobby(false);
          handleLobbyMatchStart(lobby.matchId);
        }
      });
    }
  }, [initialLobbyId, lobbyPassword, handleLobbyMatchStart]);

  useSSEConnection({
    streamFactory: lobbySseStreamFactory,
    onEvent: handleLobbySseEvent,
    connectionName: `loom-lobby-${initialLobbyId}`,
    onReconnect: handleLobbySseReconnect,
    enabled: initialLobbyId !== undefined && isInLobby,
  });

  // --- Controls state for parent rendering ---

  // Studio: restart starts a new match immediately; play: restart goes to idle (start screen)
  const handleRestart = React.useCallback(() => {
    if (isStudio) {
      lifecycle.startMatch();
    } else {
      lifecycle.restart();
    }
  }, [isStudio, lifecycle.startMatch, lifecycle.restart]);

  const controlsState: GameControlsState = React.useMemo(
    () => ({
      gameId,
      matchId: lifecycle.matchId,
      players: lifecycle.players,
      viewingPlayer: lifecycle.viewingPlayer,
      onPlayerSwitch: lifecycle.switchPlayer,
      onRestart: handleRestart,
      tutorialMode,
      onTutorialModeChange: setTutorialMode,
      isGameComplete: lifecycle.isGameComplete,
    }),
    [
      gameId,
      lifecycle.matchId,
      lifecycle.players,
      lifecycle.viewingPlayer,
      lifecycle.switchPlayer,
      handleRestart,
      tutorialMode,
      setTutorialMode,
      lifecycle.isGameComplete,
    ],
  );

  React.useEffect(() => {
    if (!onControlsReady) return;
    onControlsReady(lifecycle.matchId ? controlsState : null);
  }, [onControlsReady, lifecycle.matchId, controlsState]);

  // --- Derived values ---

  const resolvedGameId = lifecycle.resolvedGameId ?? gameId ?? null;

  const playerNames = React.useMemo(
    () => Object.fromEntries(lifecycle.players.map((p) => [p.slot, p.username])),
    [lifecycle.players],
  );

  const victoryChildren = (
    <>
      {resolvedGameId && gameTitle && leaderboardMode && leaderboardMode !== "none" && (
        <LeaderboardPage
          gameId={resolvedGameId}
          gameTitle={gameTitle}
          leaderboardMode={leaderboardMode}
          date={isDaily ? (targetDateProp ?? new Date().toISOString().split("T")[0]) : undefined}
          compact
        />
      )}
      {isDaily && gameId && <PreviousDaysInline gameId={gameId} />}
    </>
  );

  const animationProps = {
    titleAnimationClass: getAnimationClass(startScreenConfig?.titleAnimation),
    buttonAnimationClass: getAnimationClass(startScreenConfig?.buttonAnimation),
  };

  const handleOpenLobby = React.useCallback(() => {
    // Users must be signed in (not launch users) to create lobbies
    if (!session?.user || isLaunchUser(session.user)) {
      openAuthModal();
      return;
    }
    setIsLobbySheetOpen(true);
  }, [session?.user, openAuthModal]);

  const handleMenuOpen = React.useCallback(() => {
    setShowMenuDrawer(true);
  }, []);

  const handlePlayerTapped = React.useCallback((player: PlayerTappedData) => {
    setSelectedPlayer(player);
    setShowPlayerDrawer(true);
  }, []);

  const handleChallengeFriends = React.useCallback(async () => {
    if (!gameId) return;
    const isDiscoverPlay = window.location.pathname.startsWith("/discover/play/");
    await copyChallengeLinkToClipboard(gameId, isDiscoverPlay);
  }, [gameId]);

  // --- Shared phase content ---

  const phaseContent = !isHeaderColorReady ? null : (
    <PhaseContent
      lifecycle={lifecycle}
      gameTitle={gameTitle}
      gameColors={gameColors}
      subtitle={subtitle}
      gameDescription={gameDescription}
      isDaily={isDaily}
      showVictoryScreen={showVictoryScreen}
      maxPlayers={maxPlayers}
      targetDate={targetDateProp}
      animationProps={animationProps}
      onLobbyOpen={handleOpenLobby}
      onChallengeFriends={isStudio ? undefined : handleChallengeFriends}
      quickRules={quickRules}
      winCondition={winCondition}
      showStartScreen={shouldRenderStartScreen}
      onStart={handleStartFromPreMatch}
      onRestart={handleRestart}
      victoryChildren={victoryChildren}
      victoryFooter={winScreenContent}
      playerNames={playerNames}
      bundleRefreshTrigger={bundleRefreshTrigger}
      agentTestState={agentTestState}
      inspectMode={inspectMode}
      onElementInspected={handleElementInspected}
      onGameColors={handleGameColors}
      onMenuOpen={handleMenuOpen}
      onPlayerTapped={handlePlayerTapped}
      onReportClick={!isStudio ? () => setShowReportModal(true) : undefined}
      disableLobby={disableLobby}
      assetOverrides={assetOverrides}
      tutorialMode={tutorialMode}
      victoryReady={victoryReady}
      victoryDismissed={victoryDismissed}
      onVictoryDismiss={() => setVictoryDismissed(true)}
      onShowResults={() => setVictoryDismissed(false)}
    />
  );

  // Content that goes inside the phone frame, including overlays
  const frameContent = (
    <div className="h-full relative" style={getGameColorStyles(gameColors)}>
      {phaseContent}
      <GameMenuDrawer
        isOpen={showMenuDrawer}
        onClose={() => setShowMenuDrawer(false)}
        gameTitle={gameTitle}
        onRulesClick={gameDescription ? () => setShowRulesModal(true) : undefined}
        showResign={false}
        isGameComplete={lifecycle.isGameComplete}
        onReportClick={!isStudio ? () => setShowReportModal(true) : undefined}
      />
      <PlayerDrawer
        isOpen={showPlayerDrawer}
        onClose={() => setShowPlayerDrawer(false)}
        player={selectedPlayer}
        headerColor={gameColors?.header}
      />
      {gameDescription && (
        <RulesModal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          gameTitle={gameTitle ?? "Game"}
          gameDescription={gameDescription}
        />
      )}
      {!isStudio && (
        <ReportGameModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          matchId={lifecycle.matchId}
          gameId={lifecycle.resolvedGameId ?? gameId}
          onReportSubmitted={() => {
            setShowReportModal(false);
            navigate({ to: "/" });
          }}
        />
      )}
    </div>
  );

  const lobbySheet = !disableLobby && (maxPlayers ?? 1) > 1 && (
    <LobbyBottomSheet
      isOpen={isLobbySheetOpen}
      onOpenChange={setIsLobbySheetOpen}
      gameId={gameId}
      slug={slug}
      minPlayers={minPlayers}
      maxPlayers={maxPlayers ?? 1}
      onMatchStart={handleLobbyMatchStart}
      initialLobbyId={initialLobbyId}
    />
  );

  // --- Render ---

  // Studio embedded: toolbar + phone frame
  if (isStudio && embedded) {
    const toolbar = (
      <PreviewControlsToolbar
        selectedDevice={selectedDevice}
        onDeviceChange={setSelectedDevice}
        browserType={browserType}
        onBrowserTypeChange={setBrowserType}
        players={lifecycle.players}
        viewingPlayer={lifecycle.viewingPlayer}
        onPlayerSwitch={lifecycle.switchPlayer}
        playerCount={internalPlayerCount}
        onPlayerCountChange={handlePlayerCountChange}
        minPlayers={minPlayers}
        maxPlayers={maxPlayers ?? 1}
        onRestart={handleRestart}
        onResetPlayData={onResetPlayData}
        isLoading={lifecycle.phase.type === "starting"}
        tutorialMode={tutorialMode}
        onTutorialModeChange={setTutorialMode}
        inspectMode={inspectMode}
        onInspectModeChange={onElementInspected ? setInspectMode : undefined}
        enabledBotPlayerIds={botPlay.botSlots}
        onBotToggle={handleBotToggle}
        versionHistoryOpen={versionHistoryOpen}
        onToggleVersionHistory={onToggleVersionHistory}
        onRefreshSandbox={onRefreshSandbox}
        isRefreshingSandbox={isRefreshingSandbox}
        onBack={isMobile && studioMobileOnBack ? studioMobileOnBack : undefined}
      />
    );

    return (
      <div className="h-full flex flex-col">
        {!isMobile && toolbar}
        {belowToolbarSlot}
        <div className="flex-1 min-h-0 flex">
          {sideSlot}
          <div className="flex-1 min-w-0 relative">
            {isMobile ? (
              <div className="h-full">{frameContent}</div>
            ) : (
              <PhoneFrame
                deviceWidth={effectiveDeviceWidth}
                deviceHeight={effectiveDeviceHeight}
                showBrowserChrome={browserType !== "none"}
                browserType={browserType}
                headerColor={gameColors?.header}
              >
                {frameContent}
              </PhoneFrame>
            )}
          </div>
        </div>
        {isMobile && toolbar}
        {lobbySheet}
      </div>
    );
  }

  // Non-studio embedded: simple phone frame
  if (embedded) {
    return (
      <div className="h-full relative">
        {isMobile ? (
          <div className="h-full">{frameContent}</div>
        ) : (
          <PhoneFrame
            deviceWidth={effectiveDeviceWidth}
            deviceHeight={effectiveDeviceHeight}
            showBrowserChrome={effectiveBrowserChrome}
            browserType={browserType}
            headerColor={gameColors?.header}
          >
            {frameContent}
          </PhoneFrame>
        )}
        {lobbySheet}
      </div>
    );
  }

  return (
    <>
      <div className="h-full flex flex-col">
        <div className="md:hidden shrink-0 bg-card border-b border-border px-3 py-2">
          <div className="min-w-0 pr-10">
            <span className="block truncate text-sm font-medium text-foreground">
              {gameTitle ?? "Game"}
            </span>
          </div>
          <div className="mt-2">
            <GameControls state={controlsState} variant="toolbar" />
          </div>
        </div>

        <div className="hidden md:block shrink-0 bg-card border-b border-border px-3 py-2">
          <span className="block text-sm font-medium text-foreground">{gameTitle ?? "Game"}</span>
          <div className="mt-2">
            <GameControls state={controlsState} variant="toolbar" />
          </div>
        </div>

        <div className="flex-1 min-h-0">
          {isMobile || !phoneFrame ? (
            <div className="h-full">{frameContent}</div>
          ) : (
            <PhoneFrame
              deviceWidth={effectiveDeviceWidth}
              deviceHeight={effectiveDeviceHeight}
              showBrowserChrome={effectiveBrowserChrome}
              browserType={browserType}
              headerColor={gameColors?.header}
            >
              {frameContent}
            </PhoneFrame>
          )}
        </div>
      </div>

      <MobileNavSheet isOpen={isNavSheetOpen} onOpenChange={setIsNavSheetOpen}>
        {(closeSheet) => <GameControls state={controlsState} onAfterAction={closeSheet} />}
      </MobileNavSheet>

      {lobbySheet}
    </>
  );
}
