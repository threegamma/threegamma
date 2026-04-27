import type { GameEvent } from "@fifth-door/loom-events";
import type { PlayerResult, SerializedGameState } from "@fifth-door/loom-renderer";
import type { GameDescription } from "@fifth-door/schemas";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type IframeToParentMessage,
  isIframeToParentMessage,
  type ParentToIframeMessage,
  type PreMatchScreen,
} from "@/lib/preview-protocol";
import {
  CHROME_BOTTOM_BAR_HEIGHT,
  CHROME_GRAY,
  CHROME_STATUS_BAR_HEIGHT,
  CHROME_URL_BAR_HEIGHT,
  ChromeBottomBar,
  ChromeStatusBar,
  ChromeUrlBar,
} from "./ChromeBrowserChrome";
import {
  SAFARI_BOTTOM_BAR_HEIGHT,
  SAFARI_URL_BAR_HEIGHT,
  SafariBottomBar,
  SafariStatusBar,
  SafariUrlBar,
  STATUS_BAR_HEIGHT,
} from "./SafariBrowserChrome";

export type BrowserType = "safari" | "chrome" | "none";

interface IframePreviewProps {
  deviceWidth: number;
  deviceHeight: number;
  /** Whether to render the simulated device bezel/frame */
  showDeviceFrame?: boolean;
  /** Game state for active game - mutually exclusive with preMatch */
  gameState?: SerializedGameState | null;
  playerId?: number;
  playerNames?: Record<number, string>;
  events?: GameEvent[];
  isLoading?: boolean;
  isGameComplete?: boolean;
  gameResults?: PlayerResult[];
  assetMap?: Map<string, string>;
  /** Pre-match screen configuration - mutually exclusive with gameState */
  preMatch?: PreMatchScreen;
  /** Game title for iframe header (used during active gameplay) */
  gameTitle?: string;
  /** Game description for rules modal (used during active gameplay) */
  gameDescription?: GameDescription | null;
  /** Whether to show simulated browser chrome (default: false) */
  showBrowserChrome?: boolean;
  /** Type of browser chrome to show (default: "safari") */
  browserType?: BrowserType;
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
  onAction: (actionName: string, data?: unknown) => void;
  onRestart: () => void;
  onResign?: () => void;
  onTutorialModeChange?: (enabled: boolean) => void;
  onScreenshotCapture?: (dataUrl: string) => void;
  onLobbyOpen?: () => void;
}

interface ScreenshotRequest {
  resolve: (dataUrl: string) => void;
}

export function IframePreview({
  deviceWidth,
  deviceHeight,
  showDeviceFrame = true,
  gameState,
  playerId = 1,
  playerNames = {},
  events = [],
  isLoading = false,
  isGameComplete = false,
  gameResults,
  assetMap,
  preMatch,
  gameTitle,
  gameDescription,
  showBrowserChrome = false,
  browserType = "safari",
  tutorialMode = false,
  finalTimerSeconds,
  leaderboard,
  onAction,
  onRestart,
  onResign,
  onTutorialModeChange,
  onLobbyOpen,
}: IframePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(1);
  const [isIframeReady, setIsIframeReady] = useState(false);
  const screenshotRequestRef = useRef<ScreenshotRequest | null>(null);

  const headerColor = "#074030";

  // Calculate scale to fit device in container
  useEffect(() => {
    if (!showDeviceFrame) {
      setScale(1);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const updateScale = () => {
      const padding = 48;
      const availableWidth = container.clientWidth - padding;
      const availableHeight = container.clientHeight - padding;

      // Guard against invalid dimensions
      if (availableWidth <= 0 || availableHeight <= 0) {
        setScale(0.5); // Reasonable fallback
        return;
      }

      const scaleX = availableWidth / deviceWidth;
      const scaleY = availableHeight / deviceHeight;
      const newScale = Math.max(0.1, Math.min(scaleX, scaleY, 1)); // Ensure positive scale

      setScale(newScale);
    };

    updateScale();

    const resizeObserver = new ResizeObserver(updateScale);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, [deviceWidth, deviceHeight, showDeviceFrame]);

  // Send state to iframe when props change
  const sendState = useCallback(() => {
    if (!iframeRef.current?.contentWindow || !isIframeReady) return;

    // If preMatch is set, send pre-match screen instead of game state
    if (preMatch) {
      const message: ParentToIframeMessage = {
        type: "SET_PRE_MATCH",
        preMatch,
      };
      iframeRef.current.contentWindow.postMessage(message, window.location.origin);
      return;
    }

    const message: ParentToIframeMessage = {
      type: "SET_STATE",
      gameState: gameState ?? null,
      playerId,
      playerNames,
      isLoading,
      isGameComplete,
      gameResults,
      assetMap: Object.fromEntries(assetMap ?? new Map()),
      gameTitle,
      gameDescription,
      tutorialMode,
      finalTimerSeconds,
      leaderboard,
    };

    iframeRef.current.contentWindow.postMessage(message, window.location.origin);
  }, [
    gameState,
    playerId,
    playerNames,
    isLoading,
    isGameComplete,
    gameResults,
    assetMap,
    preMatch,
    gameTitle,
    gameDescription,
    tutorialMode,
    finalTimerSeconds,
    leaderboard,
    isIframeReady,
  ]);

  // Send events separately (they change frequently)
  const sendEvents = useCallback(() => {
    if (!iframeRef.current?.contentWindow || !isIframeReady) return;

    const message: ParentToIframeMessage = {
      type: "SET_EVENTS",
      events,
    };

    iframeRef.current.contentWindow.postMessage(message, window.location.origin);
  }, [events, isIframeReady]);

  // Send state when ready or when state changes
  useEffect(() => {
    sendState();
  }, [sendState]);

  // Send events when they change
  useEffect(() => {
    sendEvents();
  }, [sendEvents]);

  // Listen for messages from iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!isIframeToParentMessage(event.data)) return;

      const message = event.data as IframeToParentMessage;

      switch (message.type) {
        case "READY":
          setIsIframeReady(true);
          break;

        case "ACTION":
          onAction(message.actionName, message.data);
          break;

        case "RESTART_REQUESTED":
          onRestart();
          break;

        case "TUTORIAL_MODE_CHANGE":
          onTutorialModeChange?.(message.enabled);
          break;

        case "RESIGN":
          onResign?.();
          break;

        case "LOBBY_REQUESTED":
          onLobbyOpen?.();
          break;

        case "SCREENSHOT_RESULT":
          if (screenshotRequestRef.current) {
            screenshotRequestRef.current.resolve(message.dataUrl);
            screenshotRequestRef.current = null;
          }
          break;
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onAction, onRestart, onTutorialModeChange, onResign, onLobbyOpen]);

  // Reset iframe ready state when src changes (e.g., device size change triggers reload)
  useEffect(() => {
    setIsIframeReady(false);
  }, []);

  // Public method to request screenshot (can be called via ref if needed)
  const requestScreenshot = useCallback((): Promise<string> => {
    return new Promise((resolve) => {
      if (!iframeRef.current?.contentWindow || !isIframeReady) {
        resolve("");
        return;
      }

      screenshotRequestRef.current = { resolve };

      const message: ParentToIframeMessage = { type: "REQUEST_SCREENSHOT" };
      iframeRef.current.contentWindow.postMessage(message, window.location.origin);

      // Timeout after 5s
      setTimeout(() => {
        if (screenshotRequestRef.current) {
          screenshotRequestRef.current.resolve("");
          screenshotRequestRef.current = null;
        }
      }, 5000);
    });
  }, [isIframeReady]);

  // Expose requestScreenshot via a custom attribute for parent to access
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      (
        container as HTMLDivElement & { requestScreenshot?: () => Promise<string> }
      ).requestScreenshot = requestScreenshot;
    }
  }, [requestScreenshot]);

  // Calculate effective content height when browser chrome is shown
  const getChromeHeight = () => {
    if (!showBrowserChrome || browserType === "none") return 0;
    if (browserType === "safari") {
      return STATUS_BAR_HEIGHT + SAFARI_URL_BAR_HEIGHT + SAFARI_BOTTOM_BAR_HEIGHT;
    }
    if (browserType === "chrome") {
      return CHROME_STATUS_BAR_HEIGHT + CHROME_URL_BAR_HEIGHT + CHROME_BOTTOM_BAR_HEIGHT;
    }
    return 0;
  };
  const browserChromeHeight = getChromeHeight();
  const contentHeight = deviceHeight - browserChromeHeight;

  // Use inline styles for critical layout to avoid CSS specificity issues
  const containerStyle: React.CSSProperties = {
    height: "100%",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "var(--background)",
    padding: showDeviceFrame ? "1.5rem" : "0",
  };

  const frameStyle: React.CSSProperties = {
    position: "relative",
    overflow: "hidden",
    flexShrink: 0,
    width: showDeviceFrame ? deviceWidth : "100%",
    height: showDeviceFrame ? deviceHeight : "100%",
    display: "flex",
    flexDirection: "column",
    backgroundColor: showBrowserChrome
      ? browserType === "safari"
        ? headerColor
        : browserType === "chrome"
          ? CHROME_GRAY
          : undefined
      : undefined,
    transform: showDeviceFrame ? `scale(${scale})` : undefined,
    transformOrigin: showDeviceFrame ? "center" : undefined,
    // Ensure border doesn't reduce content area (overrides Tailwind's border-box)
    boxSizing: showDeviceFrame ? "content-box" : "border-box",
    // Bezel styling
    boxShadow: showDeviceFrame ? "0 25px 50px -12px rgb(0 0 0 / 0.25)" : "none",
    borderRadius: showDeviceFrame ? 44 : 0,
    border: showDeviceFrame ? "8px solid #1a1a1a" : "none",
  };

  const iframeStyle: React.CSSProperties = {
    width: "100%",
    height: showDeviceFrame ? contentHeight : "100%",
    border: "none",
  };

  return (
    <div ref={containerRef} className="iframe-preview" style={{ height: "100%", width: "100%" }}>
      <div style={containerStyle}>
        <div style={frameStyle}>
          {showBrowserChrome && browserType === "safari" && (
            <>
              <SafariStatusBar headerColor={headerColor} />
              <SafariUrlBar headerColor={headerColor} />
            </>
          )}
          {showBrowserChrome && browserType === "chrome" && (
            <>
              <ChromeStatusBar />
              <ChromeUrlBar />
            </>
          )}
          <iframe ref={iframeRef} src="/preview/game" title="Game Preview" style={iframeStyle} />
          {showBrowserChrome && browserType === "safari" && (
            <SafariBottomBar headerColor={headerColor} />
          )}
          {showBrowserChrome && browserType === "chrome" && <ChromeBottomBar />}
        </div>
      </div>
    </div>
  );
}

export type { IframePreviewProps };
