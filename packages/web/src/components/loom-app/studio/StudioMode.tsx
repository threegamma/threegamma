import {
  DEFAULT_LOOM_AGENT_EFFORT,
  type GameDescription,
  type LeaderboardMode,
  LOOM_AGENT_EFFORT_LABELS,
  LOOM_AGENT_MODEL_LABELS,
  type LoomAgentEffort,
  type LoomAgentModelKey,
  type PlayStyle,
} from "@fifth-door/loom";
import { DEVICE_PRESETS } from "@fifth-door/loom-renderer";
import type {
  AgentSessionEvent,
  BuildStage,
  GameStatus,
  LoomAttachment,
  LoomMessageImage,
  LoomMessageMetadata,
  QuestionsEventData,
} from "@fifth-door/schemas";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { Image, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, Search } from "lucide-react";
import React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAgentSessionUpdates } from "@/hooks/useAgentSessionUpdates";
import { useBotPlay } from "@/hooks/useBotPlay";
import { useNotificationSound } from "@/hooks/useNotificationSound";
import { orpc, orpcClient } from "@/lib/api";
import { useIsAdmin } from "@/lib/auth";
import type { InspectedElement } from "@/lib/element-inspector";
import { formatInspectedElementContext, humanLabel } from "@/lib/element-inspector";
import { captureEvent } from "@/lib/posthog";
import { useStudioInitStore } from "@/stores/studioInitStore";
import { AssetGrid, type AssetSubTab } from "../AssetsMode";
import { ContentViewer } from "../ContentViewer";
import { GamePlayer } from "../GamePlayer";
import { MobileAppShell } from "../MobileAppShell";
import { PlayViewportContainer, playDialogContentClassName } from "../PlayViewportContainer";
import { EmptyState } from "../primitives";
import { ChatInput, type PendingImage } from "./ChatInput";
import { ChatThread, type ChatThreadHandle } from "./ChatThread";
import { DeleteSessionDialog } from "./DeleteSessionDialog";
import { FeaturedGamesPreview } from "./FeaturedGamesPreview";
import { FeedbackDialog } from "./FeedbackDialog";
import { type BrowserType, IframePreview } from "./IframePreview";
import { NewSessionDialog } from "./NewSessionDialog";
import { NextSteps } from "./NextSteps";
import { PreviewControlsToolbar } from "./PreviewControlsToolbar";
import { PublishPreviewPanel, PublishView } from "./PublishView";
import { extractRateLimitExceeded, RateLimitDialog } from "./RateLimitDialog";
import { SessionSidebar } from "./SessionSidebar";
import { getToolLoadingMessage, summarizeToolInput, summarizeToolOutput } from "./toolSummary";
import type {
  ActiveQuestions,
  AgentTestState,
  ChatMessage,
  ChatSession,
  LastError,
  LoomSessionId,
  QueuedMessage,
  SessionState,
  SessionUsageSnapshot,
  ViewMode,
} from "./types";
import { VersionHistoryPanel } from "./VersionHistoryPanel";

/** Default model for new studio sessions */
const STUDIO_DEFAULT_MODEL: LoomAgentModelKey = "CLAUDE_4_5_OPUS";

const START_SCREEN_ANIMATION_CLASS_MAP: Record<string, string> = {
  none: "",
  wiggle: "animate-wiggle",
  bounce: "animate-bounce",
  pulse: "animate-pulse",
  float: "animate-float",
  shake: "animate-shake",
  glow: "animate-glow",
  pop: "animate-pop",
};

function getStartScreenAnimationClass(animation: string | undefined): string | undefined {
  if (!animation) return undefined;
  return START_SCREEN_ANIMATION_CLASS_MAP[animation];
}

interface StudioModeProps {
  sessionId?: LoomSessionId;
  view?: ViewMode;
}

/**
 * Studio mode - conversational game design and generation.
 * ChatGPT-style interface with session switching.
 */
export function StudioMode({ sessionId: initialSessionId, view }: StudioModeProps) {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const { playBuildReady } = useNotificationSound();
  const userIsAdmin = useIsAdmin();

  const navigate = useNavigate();

  // View mode state - synced with URL for persistable views, local-only for game mode
  const [viewMode, setViewModeLocal] = React.useState<ViewMode>(view ?? "chat");

  // Sync URL → local state when browser back/forward or external navigation occurs
  React.useEffect(() => {
    const urlView = view ?? "chat";
    setViewModeLocal((current) => {
      // Don't overwrite game mode (it's local-only and not in URL)
      if (current === "game") return current;
      // Sync with URL if different
      return urlView !== current ? urlView : current;
    });
  }, [view]);

  // Update both local state and URL (for persistable views)
  const setViewMode = React.useCallback(
    (mode: ViewMode) => {
      setViewModeLocal(mode);
      // Game mode is local-only — don't navigate
      if (mode === "game") return;
      const id = String(activeSessionIdRef.current ?? "new");
      navigate({
        to: "/sessions/$id/$tab",
        params: { id, tab: mode },
        replace: true,
      });
    },
    [navigate],
  );

  // Track previous view mode when entering game mode (for back navigation)
  const [previousViewMode, setPreviousViewMode] = React.useState<ViewMode>("chat");

  // Session state
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);
  const [hasMoreSessions, setHasMoreSessions] = React.useState(false);
  const [isLoadingMoreSessions, setIsLoadingMoreSessions] = React.useState(false);
  const [isSearchingSessions, setIsSearchingSessions] = React.useState(false);
  const [sessionSearchQuery, setSessionSearchQuery] = React.useState("");
  const searchDebounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionSearchQueryRef = React.useRef("");
  const [activeSessionId, setActiveSessionId] = React.useState<LoomSessionId | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [gameId, setGameId] = React.useState<number | null>(null);
  const gameIdRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    gameIdRef.current = gameId;
  }, [gameId]);
  const [gameSlug, setGameSlug] = React.useState<string | null>(null);
  const [gameTitle, setGameTitle] = React.useState<string | null>(null);
  const [minPlayers, setMinPlayers] = React.useState<number | null>(null);
  const [maxPlayers, setMaxPlayers] = React.useState<number | null>(null);
  const [leaderboardMode, setLeaderboardMode] = React.useState<LeaderboardMode | null>(null);
  const [previewRefreshTrigger, setPreviewRefreshTrigger] = React.useState(0);
  const [assetOverrides, setAssetOverrides] = React.useState<Record<string, string>>({});
  const [versionHistoryOpen, setVersionHistoryOpen] = React.useState(false);
  const [previewVersionId, setPreviewVersionId] = React.useState<number | null>(null);
  const [playtestTargetDate, setPlaytestTargetDate] = React.useState<string | undefined>(undefined);
  const [hasActiveVersion, setHasActiveVersion] = React.useState(false);
  const [playStyle, setPlayStyle] = React.useState<PlayStyle | null>(null);
  const [gameDescription, setGameDescription] = React.useState<GameDescription | null>(null);
  const [sessionState, setSessionState] = React.useState<SessionState>("idle");
  const [sessionModelKey, setSessionModelKey] = React.useState<LoomAgentModelKey | null>(null);
  const [sessionEffort, setSessionEffort] = React.useState<LoomAgentEffort | null>(null);
  const [sessionDisableThinking, setSessionDisableThinking] = React.useState(false);
  const [lastError, setLastError] = React.useState<LastError | null>(null);
  const [pendingImages, setPendingImages] = React.useState<PendingImage[]>([]);
  const [isDraggingImage, setIsDraggingImage] = React.useState(false);
  const [rateLimitExceeded, setRateLimitExceeded] = React.useState<{
    type: "session_monthly" | "user_monthly" | "user_per_minute";
    limit: number;
    current: number;
    resetAt?: string;
  } | null>(null);

  // Start screen animation config for the preview panel
  const { data: gameDetailsForPreview } = useQuery({
    ...orpc.games.getBySlug.queryOptions({ input: { slug: gameSlug! } }),
    enabled: !!gameSlug,
  });
  const startScreenTitleAnimClass = getStartScreenAnimationClass(
    gameDetailsForPreview?.startScreenConfig?.titleAnimation,
  );
  const startScreenButtonAnimClass = getStartScreenAnimationClass(
    gameDetailsForPreview?.startScreenConfig?.buttonAnimation,
  );
  // Sidebar collapse state (desktop only), persisted in localStorage
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(() => {
    try {
      return localStorage.getItem("studio-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const toggleSidebar = React.useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("studio-sidebar-collapsed", String(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  }, []);

  // UI state
  const [inputValue, setInputValue] = React.useState("");
  const [currentStep, setCurrentStep] = React.useState<string | null>(null);
  const [inProgressToolId, setInProgressToolId] = React.useState<number | null>(null);
  const [isStreamingText, setIsStreamingText] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [queuedMessages, setQueuedMessages] = React.useState<QueuedMessage[]>([]);

  // Build progress state
  const [gameStatus, setGameStatus] = React.useState<GameStatus>("unbuilt");
  const [buildStage, setBuildStage] = React.useState<BuildStage | null>(null);
  const [hasCompletedBuild, setHasCompletedBuild] = React.useState(false);
  const [isRemixBuilding, setIsRemixBuilding] = React.useState(false);

  // Helper to reset all processing-related state
  // Note: activeQuestions is NOT cleared here - it persists until user answers all questions
  const resetProcessingState = React.useCallback(() => {
    setSessionState("ready");
    setCurrentStep(null);
    setInProgressToolId(null);
    setIsStreamingText(false);
    setAgentTestState(null);
    setBuildStage(null);
  }, []);

  // Dialog state
  const [showNewSessionDialog, setShowNewSessionDialog] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<ChatSession | null>(null);
  const [showFeedbackDialog, setShowFeedbackDialog] = React.useState(false);
  const [devMode, setDevMode] = React.useState(false);
  const [sessionUsageSnapshot, setSessionUsageSnapshot] = React.useState<
    SessionUsageSnapshot | undefined
  >(undefined);
  const [agentTestState, setAgentTestState] = React.useState<AgentTestState | null>(null);
  const [inspectedElement, setInspectedElement] = React.useState<InspectedElement | null>(null);
  const [activeQuestions, setActiveQuestions] = React.useState<ActiveQuestions | null>(null);

  // Draft session state - session is only created on first message
  const [isDraftSession, setIsDraftSession] = React.useState(false);
  const [draftModelKey, setDraftModelKey] = React.useState<LoomAgentModelKey>(STUDIO_DEFAULT_MODEL);
  const [draftEffort, setDraftEffort] = React.useState<LoomAgentEffort>(DEFAULT_LOOM_AGENT_EFFORT);
  const [draftDisableThinking, setDraftDisableThinking] = React.useState(false);
  const [draftAgentType, setDraftAgentType] = React.useState<string | undefined>(undefined);

  // Asset sub-tab state (lifted so preview panel can react to it)
  const [assetSubTab, setAssetSubTab] = React.useState<AssetSubTab>("ingame");
  const [startScreenPreviewDevice, setStartScreenPreviewDevice] = React.useState(
    DEVICE_PRESETS.find((d) => d.name === "iPhone 16") ?? DEVICE_PRESETS[0],
  );
  const [startScreenPreviewBrowserType, setStartScreenPreviewBrowserType] =
    React.useState<BrowserType>("safari");
  const [startScreenPreviewPlayerCount, setStartScreenPreviewPlayerCount] = React.useState(1);
  const [startScreenTutorialMode, setStartScreenTutorialMode] = React.useState(false);
  const [startScreenRefreshKey, setStartScreenRefreshKey] = React.useState(0);
  const [startScreenMatchId, setStartScreenMatchId] = React.useState<number | null>(null);

  React.useEffect(() => {
    setStartScreenPreviewPlayerCount(minPlayers ?? 1);
  }, [minPlayers]);

  // Local nav sheet state for coordinating with lobby sheet (page variant only)
  const [isLocalNavSheetOpen, setIsLocalNavSheetOpen] = React.useState(false);

  // Handler for playtesting a specific date (daily games)
  const handlePlaytestDate = React.useCallback((date: string) => {
    setPlaytestTargetDate(date);
    setPreviewRefreshTrigger((prev) => prev + 1);
  }, []);
  const chatThreadRef = React.useRef<ChatThreadHandle>(null);
  const wasAtBottomRef = React.useRef(true);
  const programmaticScrollUntilRef = React.useRef(0);
  const isStoppingForQueueRef = React.useRef(false);
  const queuedMessagesRef = React.useRef<QueuedMessage[]>([]);
  const didAutoSendRef = React.useRef(false);
  const activeSessionIdRef = React.useRef<LoomSessionId | null>(null);
  const sessionStateRef = React.useRef<SessionState>("idle");
  const agentStreamConnectedRef = React.useRef(false);
  const suppressConnectSessionSyncRef = React.useRef(false);
  const messagesRef = React.useRef(messages);
  React.useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);
  const buildStageRef = React.useRef(buildStage);
  React.useEffect(() => {
    buildStageRef.current = buildStage;
  }, [buildStage]);

  const buildStageClearTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const accumulatedContentRef = React.useRef("");
  const currentMessageIdRef = React.useRef(-1);
  const shownBuildContentRef = React.useRef<Set<string>>(new Set());
  const devModeRef = React.useRef(false);
  const toolUseStartTimeRef = React.useRef<Date | null>(null);
  const sendQueuedMessagesRef = React.useRef<(sessionId: LoomSessionId) => void>(() => {});
  const sendMessageRef = React.useRef<
    (options: {
      content: string;
      sessionId: LoomSessionId;
      modelKey: LoomAgentModelKey;
      effort?: LoomAgentEffort;
      disableThinking?: boolean;
      role?: "user" | "system";
      metadata?: Pick<LoomMessageMetadata, "questionsData">;
    }) => Promise<void>
  >(async () => {});

  // Keep refs in sync with state
  React.useEffect(() => {
    queuedMessagesRef.current = queuedMessages;
  }, [queuedMessages]);

  React.useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
    agentStreamConnectedRef.current = false;
  }, [activeSessionId]);

  React.useEffect(() => {
    sessionStateRef.current = sessionState;
  }, [sessionState]);

  React.useEffect(() => {
    devModeRef.current = devMode;
  }, [devMode]);

  React.useEffect(() => {
    if (isDraftSession) {
      agentStreamConnectedRef.current = false;
    }
  }, [isDraftSession]);

  const scrollToBottom = React.useCallback((behavior: ScrollBehavior = "smooth") => {
    programmaticScrollUntilRef.current = Date.now() + 600;

    const scrollContainer = chatThreadRef.current?.scrollContainer;
    if (scrollContainer) {
      scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior });
    }
  }, []);

  const setAutoFollowAttached = React.useCallback((attached: boolean) => {
    wasAtBottomRef.current = attached;
  }, []);

  const forceReattachToBottom = React.useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      // Guard against intermediate scroll events before our programmatic scroll lands.
      programmaticScrollUntilRef.current = Date.now() + 1200;
      setAutoFollowAttached(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToBottom(behavior);
        });
      });
    },
    [scrollToBottom, setAutoFollowAttached],
  );

  const waitForAgentStreamConnection = React.useCallback(
    async (sessionId: LoomSessionId, timeoutMs = 3000) => {
      if (agentStreamConnectedRef.current && activeSessionIdRef.current === sessionId) {
        return;
      }

      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        if (agentStreamConnectedRef.current && activeSessionIdRef.current === sessionId) {
          return;
        }
      }

      console.warn("Agent stream did not connect before send timeout", { sessionId, timeoutMs });
    },
    [],
  );

  const handleNearBottomChange = React.useCallback(
    (
      isNearBottom: boolean,
      scrollDirection: "up" | "down" | "none",
      scrollSource: "user" | "programmatic",
    ) => {
      const inProgrammaticWindow = Date.now() < programmaticScrollUntilRef.current;

      if (scrollDirection === "up" && scrollSource === "user") {
        setAutoFollowAttached(false);
        return;
      }

      // Ignore bottom-state updates caused by our own programmatic scrolls.
      if (inProgrammaticWindow && scrollSource === "programmatic") return;

      // Reattach when user scrolls down/settles near the bottom.
      if (scrollSource === "user" && scrollDirection !== "up" && isNearBottom) {
        setAutoFollowAttached(true);
      }
    },
    [setAutoFollowAttached],
  );

  // Keep the viewport pinned when processing indicators ("Thinking..."/"Working...") update,
  // but only if the user is already following the bottom.
  React.useEffect(() => {
    const isProcessing = sessionState === "processing" || sessionState === "generating";
    const showingStatusIndicator = isProcessing && !inProgressToolId && !isStreamingText;
    if (!showingStatusIndicator || !wasAtBottomRef.current) {
      return;
    }

    forceReattachToBottom("instant");
  }, [sessionState, inProgressToolId, isStreamingText, forceReattachToBottom]);

  // Handle game mode toggle
  const handleToggleGameMode = React.useCallback(() => {
    if (viewMode === "game") {
      // Exiting game mode - return to previous view
      setViewMode(previousViewMode);
    } else {
      // Entering game mode - store current view and switch to game
      if (gameId) {
        setPreviousViewMode(viewMode);
        setViewMode("game");
      }
    }
  }, [viewMode, previousViewMode, gameId, setViewMode]);

  // Handle back from game mode
  const handleBackFromGame = React.useCallback(() => {
    setViewMode(previousViewMode === "game" ? "chat" : previousViewMode);
  }, [previousViewMode, setViewMode]);

  // ==========================================================================
  // SESSION MANAGEMENT
  // ==========================================================================

  const SESSION_PAGE_SIZE = 20;

  const loadSessions = React.useCallback(
    async (options?: { offset?: number; search?: string; append?: boolean }) => {
      const { offset = 0, search, append = false } = options || {};
      try {
        const result = await orpcClient.loom.listSessions({
          limit: SESSION_PAGE_SIZE,
          offset,
          search: search || undefined,
        });
        if (append) {
          setSessions((prev) => [...prev, ...result.sessions]);
        } else {
          setSessions(result.sessions);
        }
        setHasMoreSessions(result.hasMore);
        return result.sessions;
      } catch (err) {
        console.error("Failed to load sessions:", err);
        return [];
      }
    },
    [],
  );

  const handleLoadMoreSessions = React.useCallback(async () => {
    setIsLoadingMoreSessions(true);
    try {
      await loadSessions({
        offset: sessions.length,
        search: sessionSearchQueryRef.current || undefined,
        append: true,
      });
    } finally {
      setIsLoadingMoreSessions(false);
    }
  }, [loadSessions, sessions.length]);

  const handleSessionSearchChange = React.useCallback(
    (query: string) => {
      setSessionSearchQuery(query);
      sessionSearchQueryRef.current = query;
      setIsSearchingSessions(true);

      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }

      searchDebounceRef.current = setTimeout(async () => {
        try {
          await loadSessions({ search: query || undefined });
        } finally {
          setIsSearchingSessions(false);
        }
      }, 300);
    },
    [loadSessions],
  );

  // Cleanup debounce timeout on unmount
  React.useEffect(() => {
    return () => {
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
    };
  }, []);

  // Sync session state from server (no navigation, no scroll, no preview refresh)
  const syncSession = React.useCallback(
    async (
      sessionId: LoomSessionId,
    ): Promise<{ gameId: number | null; messages: ChatMessage[] } | null> => {
      try {
        const result = await orpcClient.loom.getSession({ sessionId });
        setActiveSessionId(sessionId);
        setInspectedElement(null);
        setMessages(result.messages);
        setSessionUsageSnapshot(userIsAdmin ? (result.sessionUsage ?? undefined) : undefined);
        chatThreadRef.current?.clearAssistantStreamingText();
        setGameId(result.gameId);
        setGameSlug(result.gameSlug);
        setGameTitle(result.gameTitle);
        setHasActiveVersion(result.hasActiveVersion);
        setMinPlayers(result.minPlayers);
        setMaxPlayers(result.maxPlayers);
        setLeaderboardMode(result.leaderboardMode);
        setPlayStyle(result.playStyle);
        setGameDescription(result.gameDescription);
        setSessionModelKey(result.modelKey as LoomAgentModelKey);
        setSessionEffort(result.effort as LoomAgentEffort);
        setSessionDisableThinking(result.disableThinking);
        setDevMode(result.devMode);
        setLastError(result.lastError);
        setError(null);
        setSessionState(result.isProcessing ? "processing" : "ready");
        setGameStatus(result.gameStatus);
        setHasCompletedBuild(result.hasCompletedBuild);
        setIsDraftSession(false);
        if (result.pendingQuestions?.length) {
          setActiveQuestions({ questions: result.pendingQuestions });
        }
        if (result.isProcessing) {
          const progressMsg = result.messages.find(
            (m) => m.buildProgress && !m.buildProgress.completed,
          );
          if (progressMsg?.buildProgress?.stage) {
            setBuildStage(progressMsg.buildProgress.stage);
          }
        } else {
          setBuildStage(null);
        }
        return { gameId: result.gameId, messages: result.messages };
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load session");
        return null;
      }
    },
    [userIsAdmin],
  );

  // Toggle dev mode for the active session (admin only)
  const toggleDevMode = React.useCallback(async () => {
    if (!activeSessionId) return;
    try {
      await orpcClient.loom.updateSessionDevMode({
        sessionId: activeSessionId,
        devMode: !devMode,
      });
      await syncSession(activeSessionId);
    } catch {
      toast.error("Failed to toggle dev mode");
    }
  }, [activeSessionId, devMode, syncSession]);

  // Load/switch to a session (full experience: sync + navigate + scroll + preview refresh)
  const loadSession = React.useCallback(
    async (sessionId: LoomSessionId) => {
      setActiveQuestions(null);
      setAgentTestState(null);
      setIsRemixBuilding(false);
      const result = await syncSession(sessionId);

      navigate({
        to: "/sessions/$id/$tab",
        params: { id: String(sessionId), tab: "chat" },
        replace: true,
      });

      const doScroll = () => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            scrollToBottom();
          });
        });
      };
      if (isMobile) {
        setTimeout(doScroll, 300);
      } else {
        doScroll();
      }

      if (result?.gameId) {
        setPreviewRefreshTrigger((prev) => prev + 1);
      }
    },
    [syncSession, navigate, scrollToBottom, isMobile],
  );

  const createAndActivateSession = React.useCallback(
    async (opts: {
      modelKey: LoomAgentModelKey;
      effort: LoomAgentEffort;
      disableThinking?: boolean;
      agentType?: string;
    }) => {
      const result = await orpcClient.loom.createSession(opts);

      setActiveSessionId(result.sessionId);
      setSessionModelKey(result.modelKey as LoomAgentModelKey);
      setSessionEffort(result.effort as LoomAgentEffort);
      setSessionDisableThinking(result.disableThinking);
      setDevMode(false);
      setIsDraftSession(false);

      if (result.gameId) {
        setGameId(result.gameId);
        setPreviewRefreshTrigger((prev) => prev + 1);
      }

      navigate({
        to: "/sessions/$id/$tab",
        params: { id: String(result.sessionId), tab: "chat" },
        replace: true,
      });
      loadSessions({ search: sessionSearchQueryRef.current || undefined });

      return result;
    },
    [navigate, loadSessions],
  );

  const handleNewSession = React.useCallback(
    async (
      modelKey: LoomAgentModelKey,
      newEffort?: LoomAgentEffort,
      newDisableThinking?: boolean,
      agentType?: string,
      initialMessage?: string,
    ) => {
      // If already in draft mode and no initial message, just update the configuration
      if (isDraftSession && !initialMessage) {
        setDraftModelKey(modelKey);
        setDraftEffort(newEffort || DEFAULT_LOOM_AGENT_EFFORT);
        setDraftDisableThinking(newDisableThinking || false);
        setDraftAgentType(agentType);
        setShowNewSessionDialog(false);
        return;
      }

      // Reset session state
      setError(null);
      setMessages([]);
      setSessionUsageSnapshot(undefined);
      chatThreadRef.current?.clearAssistantStreamingText();
      setGameId(null);
      setGameSlug(null);
      setGameTitle(null);
      setHasActiveVersion(false);
      setIsRemixBuilding(false);
      setLeaderboardMode(null);
      setPlayStyle(null);
      setGameDescription(null);
      setShowNewSessionDialog(false);
      setActiveSessionId(null);
      setSessionModelKey(null);
      setSessionEffort(null);
      setSessionDisableThinking(false);
      setDevMode(false);
      setSessionState("ready");
      setLastError(null);
      setGameStatus("unbuilt");
      setBuildStage(null);
      setHasCompletedBuild(false);
      setActiveQuestions(null);

      if (initialMessage) {
        setSessionState("processing");
        try {
          const result = await createAndActivateSession({
            modelKey,
            effort: newEffort || DEFAULT_LOOM_AGENT_EFFORT,
            disableThinking: newDisableThinking,
            agentType,
          });
          await sendMessageRef.current({
            content: initialMessage,
            sessionId: result.sessionId,
            modelKey: result.modelKey as LoomAgentModelKey,
            effort: result.effort as LoomAgentEffort,
            disableThinking: result.disableThinking,
          });
        } catch (err) {
          setSessionState("ready");
          setError(err instanceof Error ? err.message : "Failed to create session");
        }
      } else {
        // Store draft configuration for when session is actually created
        setIsDraftSession(true);
        setDraftModelKey(modelKey);
        setDraftEffort(newEffort || DEFAULT_LOOM_AGENT_EFFORT);
        setDraftDisableThinking(newDisableThinking || false);
        setDraftAgentType(agentType);
        navigate({ to: "/sessions/$id/$tab", params: { id: "new", tab: "chat" }, replace: true });
      }
    },
    [isDraftSession, navigate, createAndActivateSession],
  );

  // Track if initialization has been done to prevent re-running on dependency changes
  const initDoneRef = React.useRef(false);
  const [studioInitUsed, setStudioInitUsed] = React.useState(false);

  React.useEffect(() => {
    if (studioInitUsed) {
      useStudioInitStore.getState().clearPersisted();
    }
  }, [studioInitUsed]);

  // Load sessions and auto-load session from URL on mount
  // If no session is selected, auto-create one to drop users straight into chat
  React.useEffect(() => {
    if (initDoneRef.current) return;
    initDoneRef.current = true;

    const init = async () => {
      await loadSessions();

      const initCtx = useStudioInitStore.getState().consume();

      if (initCtx?.type === "remix") {
        try {
          const result = await orpcClient.conversations.startRemix({
            gameId: initCtx.gameId,
            theme: initCtx.theme,
            ruleChanges: initCtx.ruleChanges,
            modelKey: STUDIO_DEFAULT_MODEL,
            effort: DEFAULT_LOOM_AGENT_EFFORT,
          });
          const sessionId = result.sessionPublicId ?? String(result.conversationId);
          captureEvent("create_remix_started", {
            game_id: initCtx.gameId,
            conversation_id: result.conversationId,
          });
          await loadSession(sessionId);
          setIsRemixBuilding(true);
          setStudioInitUsed(true);
          await waitForAgentStreamConnection(sessionId);
          sendMessageRef.current({
            content: initCtx.prompt,
            sessionId,
            modelKey: (result.modelKey as LoomAgentModelKey) ?? STUDIO_DEFAULT_MODEL,
            effort: (result.effort as LoomAgentEffort) ?? DEFAULT_LOOM_AGENT_EFFORT,
            disableThinking: result.disableThinking,
          });
        } catch (err) {
          console.error("Failed to start remix:", err);
          toast.error("Failed to start remix");
          setStudioInitUsed(true);
          await handleNewSession(STUDIO_DEFAULT_MODEL);
        }
      } else if (initialSessionId) {
        setStudioInitUsed(true);
        await loadSession(initialSessionId);
      } else {
        const fromCreateQuickstart = initCtx?.type === "create";
        await handleNewSession(
          STUDIO_DEFAULT_MODEL,
          undefined,
          undefined,
          undefined,
          fromCreateQuickstart ? initCtx.prompt : undefined,
        );
        if (fromCreateQuickstart) {
          setStudioInitUsed(true);
          captureEvent("create_studio_loaded");
        }
      }
    };
    void init();
  }, [loadSessions, loadSession, initialSessionId, handleNewSession, waitForAgentStreamConnection]);

  React.useEffect(() => {
    if (viewMode !== "chat") return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollToBottom("instant");
      });
    });
  }, [viewMode, scrollToBottom]);

  // Poll backend to detect "ghost processing" state where the Inngest job died
  // but the frontend is still stuck in processing. Check every 40 seconds.
  const GHOST_POLL_INTERVAL_MS = 40_000;
  React.useEffect(() => {
    // Only poll when we think we're processing and have an active session
    if (sessionState !== "processing" || !activeSessionId || isDraftSession) {
      return;
    }

    const pollInterval = setInterval(async () => {
      try {
        const result = await orpcClient.loom.getSession({ sessionId: activeSessionId });

        // If backend says we're not processing but we think we are, we didn't receive `done` event.
        // Distinguish between "agent failed" and "agent succeeded but we missed `done`".
        if (!result.isProcessing) {
          if (result.lastError) {
            // Agent failed — show the server-persisted error so user can retry
            setLastError(result.lastError);
          }
          // Whether success or failure, sync the session to get current state.
          // On success this picks up the completed game; on failure it shows the error.
          resetProcessingState();
          await syncSession(activeSessionId);
          // Refresh sidebar in background (title may have changed) — non-blocking
          loadSessions();
        }
      } catch (err) {
        console.warn("Processing poll failed:", err);
      }
    }, GHOST_POLL_INTERVAL_MS);

    return () => clearInterval(pollInterval);
  }, [
    sessionState,
    activeSessionId,
    isDraftSession,
    resetProcessingState,
    syncSession,
    loadSessions,
  ]);

  const handleDeleteSession = async (session: ChatSession) => {
    // Optimistic removal
    setSessions((prev) => prev.filter((s) => s.id !== session.id));

    try {
      await orpcClient.loom.deleteSession({ sessionId: session.id });
      await loadSessions({ search: sessionSearchQueryRef.current || undefined });

      // If we deleted the active session, clear state
      if (activeSessionId === session.id) {
        setActiveSessionId(null);
        setMessages([]);
        setSessionUsageSnapshot(undefined);
        chatThreadRef.current?.clearAssistantStreamingText();
        setGameId(null);
        setGameSlug(null);
        setGameTitle(null);
        setHasActiveVersion(false);
        setLeaderboardMode(null);
        setPlayStyle(null);
        setGameDescription(null);
        setSessionModelKey(null);
        setSessionEffort(null);
        setSessionDisableThinking(false);
        setDevMode(false);
        setSessionState("idle");

        // Navigate to new session
        navigate({ to: "/sessions/$id/$tab", params: { id: "new", tab: "chat" }, replace: true });
      }
    } catch (err) {
      // Restore session on failure
      setSessions((prev) => [session, ...prev]);
      setError(err instanceof Error ? err.message : "Failed to delete session");
    }
  };

  // Handler for nav sheet state changes
  const handleNavSheetOpenChange = React.useCallback((open: boolean) => {
    setIsLocalNavSheetOpen(open);
  }, []);

  // Handler for when a multiplayer match starts from lobby/start screen flows
  const handleLobbyMatchStart = React.useCallback(
    (matchId: number) => {
      setStartScreenMatchId(matchId);
      setPreviousViewMode(viewMode);
      setViewMode("game");
    },
    [viewMode, setViewMode],
  );

  // Bot play for start screen preview
  const startScreenBotPlay = useBotPlay({
    matchId: startScreenMatchId,
    enabled: !!startScreenMatchId,
  });

  const handleStartScreenBotToggle = React.useCallback(
    (playerId: number, enabled: boolean) => {
      startScreenBotPlay.setBotStatus(playerId, enabled);
    },
    [startScreenBotPlay],
  );

  // Handler to reset play data (clears seeded content and restarts match)
  const handleResetPlayData = React.useCallback(async () => {
    if (!activeSessionId) return;
    try {
      await orpcClient.loom.resetPlayData({ sessionId: activeSessionId });
      setPreviewRefreshTrigger((prev) => prev + 1);
    } catch (err) {
      console.error("Failed to reset play data", err);
    }
  }, [activeSessionId]);

  // ==========================================================================
  // MESSAGE HANDLING
  // ==========================================================================

  const sendQueuedMessages = React.useCallback(
    (sessionId: LoomSessionId) => {
      const currentQueue = queuedMessagesRef.current;
      if (currentQueue.length > 0 && sessionModelKey && !isStoppingForQueueRef.current) {
        const [firstMessage, ...remainingMessages] = currentQueue;
        setQueuedMessages(remainingMessages);
        setSessionState("processing");
        setCurrentStep("Thinking about next move...");
        // Mark that we triggered auto-send so sendMessage doesn't reset state
        didAutoSendRef.current = true;
        // Use setTimeout to avoid blocking and let React update
        setTimeout(() => {
          sendMessageRef.current({
            content: firstMessage.content,
            sessionId,
            modelKey: sessionModelKey,
            effort: sessionEffort || undefined,
            disableThinking: sessionDisableThinking,
          });
        }, 0);
      }
    },
    [sessionDisableThinking, sessionEffort, sessionModelKey],
  );

  // Keep ref in sync for use in handleAgentEvent
  React.useEffect(() => {
    sendQueuedMessagesRef.current = sendQueuedMessages;
  }, [sendQueuedMessages]);

  // Handle agent events from the unified SSE hook
  const handleAgentEvent = React.useCallback(
    async (event: AgentSessionEvent) => {
      const sessionId = activeSessionIdRef.current;
      if (!sessionId) return;

      switch (event.type) {
        // --- Dev-mode only events (streamed raw from backend) ---
        // The backend may still publish these if devMode was on at job start,
        // so guard on the client's current devMode state.

        case "text": {
          if (!devModeRef.current) break;
          const content = event.data.content;
          setLastError(null);
          setInProgressToolId(null);
          setCurrentStep(null);
          setIsStreamingText(true);

          if (currentMessageIdRef.current === -1) {
            const newMessageId = Date.now();
            const newMessage: ChatMessage = {
              id: newMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
            };
            setMessages((prev) => [...prev, newMessage]);
            currentMessageIdRef.current = newMessageId;
          }
          if (content) accumulatedContentRef.current += content;
          const msgId = currentMessageIdRef.current;
          if (msgId !== -1 && content) {
            chatThreadRef.current?.appendAssistantText(msgId, content);
          }
          break;
        }

        case "thinking": {
          if (!devModeRef.current) break;
          setCurrentStep("Thinking deeply...");
          break;
        }

        case "tool_use_start": {
          if (!devModeRef.current) break;
          setIsStreamingText(false);
          setCurrentStep("Working...");
          toolUseStartTimeRef.current = new Date();
          break;
        }

        case "tool_result": {
          if (!devModeRef.current) break;
          const { result: toolResult, streamMessageId, name: toolName } = event.data;
          if (streamMessageId) {
            const { summary, success } = summarizeToolOutput(toolName || null, toolResult);
            const now = Date.now();
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== streamMessageId) return m;
                const durationMs = m.createdAt ? now - m.createdAt.getTime() : undefined;
                return {
                  ...m,
                  toolOutputSummary: summary,
                  toolSuccess: success,
                  toolDurationMs: durationMs,
                };
              }),
            );
          }
          setInProgressToolId(null);
          setCurrentStep(null);
          if (accumulatedContentRef.current.trim() && currentMessageIdRef.current !== -1) {
            const newMessageId = Date.now();
            const newMessage: ChatMessage = {
              id: newMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
            };
            setMessages((prev) => [...prev, newMessage]);
            currentMessageIdRef.current = newMessageId;
            accumulatedContentRef.current = "";
          }
          break;
        }

        case "tool_start": {
          if (!devModeRef.current) break;
          const { name, userMessage, streamMessageId, input: toolInput } = event.data;
          setLastError(null);
          currentMessageIdRef.current = -1;
          accumulatedContentRef.current = "";
          setIsStreamingText(false);
          setCurrentStep(userMessage || getToolLoadingMessage(name));
          const toolMessageId = streamMessageId || Date.now();
          const toolMessage: ChatMessage = {
            id: toolMessageId,
            role: "tool",
            content: "",
            toolName: name || null,
            userMessage: userMessage || null,
            toolArgSummary: summarizeToolInput(name || null, toolInput),
            createdAt: toolUseStartTimeRef.current || new Date(),
          };
          toolUseStartTimeRef.current = null;
          setMessages((prev) => [...prev, toolMessage]);
          setInProgressToolId(toolMessageId);
          break;
        }

        // --- Build lifecycle events (sent in both user and dev mode) ---

        case "build_started": {
          const { acknowledgment, isEdit, isRemix } = event.data as {
            acknowledgment: string;
            isEdit?: boolean;
            isRemix?: boolean;
          };
          if (isRemix) {
            setIsRemixBuilding(true);
          }
          if (acknowledgment) {
            setLastError(null);
            setCurrentStep(null);
            setIsStreamingText(false);
            setBuildStage("researching");
            shownBuildContentRef.current.add(acknowledgment);
            const ackMessageId = Date.now();
            const progressMessageId = ackMessageId + 1;
            const ackMessage: ChatMessage = {
              id: ackMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
            };
            const progressMessage: ChatMessage = {
              id: progressMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
              buildProgress: {
                isEdit: isEdit ?? false,
                isRemix: isRemix ?? false,
                completed: false,
              },
            };
            setMessages((prev) => [...prev, ackMessage, progressMessage]);
            chatThreadRef.current?.startFakeStream(ackMessageId, acknowledgment);
            currentMessageIdRef.current = -1;
            accumulatedContentRef.current = "";
          }
          break;
        }

        case "build_complete": {
          const { userSummary } = event.data as {
            userSummary: string;
            gameSlug?: string;
            gameTitle?: string;
          };
          if (userSummary) {
            setCurrentStep(null);
            setIsStreamingText(false);
            setBuildStage("ready");
            shownBuildContentRef.current.add(userSummary);
            const summaryMessageId = Date.now();
            const summaryMessage: ChatMessage = {
              id: summaryMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
            };
            setMessages((prev) => [...prev, summaryMessage]);
            chatThreadRef.current?.startFakeStream(summaryMessageId, userSummary);
            currentMessageIdRef.current = -1;
            accumulatedContentRef.current = "";
            queryClient.invalidateQueries({ queryKey: orpc.games.getVersions.key() });
          }
          break;
        }

        // --- Shared events (always sent) ---

        case "game_created": {
          const { gameId, slug } = event.data;
          if (gameId) setGameId(gameId);
          if (slug) setGameSlug(slug);
          setGameTitle("Building your game...");
          break;
        }

        case "error": {
          const { message } = event.data;
          setLastError({
            message: message || "Something went wrong. Try again?",
            lastUserMessageId: 0,
            recoverable: true,
            timestamp: new Date().toISOString(),
          });
          break;
        }

        // Agent game testing events - show the agent's test view in the preview
        case "game_test_start": {
          const { sessionId: testSessionId, players, observation } = event.data;
          if (testSessionId && players && observation) {
            setHasActiveVersion(true);
            setAgentTestState({
              sessionId: testSessionId,
              players,
              observation,
              lastAction: { type: "start" },
              updateCount: 1,
            });
          }
          break;
        }

        case "game_test_action": {
          const { playerId, action, observation } = event.data;
          if (observation && playerId !== undefined && action) {
            setAgentTestState((prev) =>
              prev
                ? {
                    ...prev,
                    observation,
                    lastAction: {
                      type: "action",
                      playerId,
                      action,
                    },
                    updateCount: prev.updateCount + 1,
                  }
                : null,
            );
          }
          break;
        }

        case "game_test_observe": {
          const { playerId, observation } = event.data;
          if (observation && playerId !== undefined) {
            setAgentTestState((prev) =>
              prev
                ? {
                    ...prev,
                    observation,
                    lastAction: { type: "observe", playerId },
                    updateCount: prev.updateCount + 1,
                  }
                : null,
            );
          }
          break;
        }

        case "game_test_state_set": {
          const { observation } = event.data;
          if (observation) {
            setAgentTestState((prev) =>
              prev
                ? {
                    ...prev,
                    observation,
                    lastAction: { type: "state_set" },
                    updateCount: prev.updateCount + 1,
                  }
                : null,
            );
          }
          break;
        }

        case "game_test_rewind": {
          const { turn, observation } = event.data;
          if (observation && turn !== undefined) {
            setAgentTestState((prev) =>
              prev
                ? {
                    ...prev,
                    observation,
                    lastAction: { type: "rewind", turn },
                    updateCount: prev.updateCount + 1,
                  }
                : null,
            );
          }
          break;
        }

        case "build_status": {
          const { status } = event.data;
          if (status) {
            setGameStatus(status);
          }
          break;
        }

        case "build_stage": {
          const { stage } = event.data;
          if (stage) {
            const ORDER: BuildStage[] = ["researching", "building", "testing", "ready"];
            setBuildStage((prev) => {
              if (!prev) return stage;
              return ORDER.indexOf(stage) > ORDER.indexOf(prev) ? stage : prev;
            });
          }
          break;
        }

        // Agent configured match parameters for playtesting
        case "setup_match_parameters": {
          const { targetDate } = event.data as { targetDate?: string; playerCount?: number };
          if (targetDate) {
            setPlaytestTargetDate(targetDate);
          }
          break;
        }

        case "done":
          if (!isStoppingForQueueRef.current) {
            const shouldStickToBottom = wasAtBottomRef.current;
            const prevMessageIds = new Set(messagesRef.current.map((m) => m.id));
            const shownContent = shownBuildContentRef.current;
            const hadBuildStage = buildStageRef.current != null;
            setSessionState("ready");
            setCurrentStep(null);
            setInProgressToolId(null);
            setIsStreamingText(false);
            setAgentTestState(null);
            if (hadBuildStage) {
              setBuildStage("ready");
              if (buildStageClearTimerRef.current) clearTimeout(buildStageClearTimerRef.current);
              buildStageClearTimerRef.current = setTimeout(() => {
                buildStageClearTimerRef.current = null;
                setBuildStage(null);
              }, 2000);
            } else {
              setBuildStage(null);
            }
            const syncResult = await syncSession(sessionId);
            if (syncResult?.messages && !devModeRef.current) {
              for (const msg of syncResult.messages) {
                if (
                  msg.role === "assistant" &&
                  msg.content.trim() &&
                  !prevMessageIds.has(msg.id) &&
                  !shownContent.has(msg.content)
                ) {
                  chatThreadRef.current?.startFakeStream(msg.id, msg.content);
                }
              }
            }
            shownBuildContentRef.current = new Set();
            if (shouldStickToBottom) {
              forceReattachToBottom("auto");
            }
            await loadSessions({ search: sessionSearchQueryRef.current || undefined });
            queryClient.invalidateQueries({ queryKey: orpc.games.getBySlug.key() });
            sendQueuedMessagesRef.current(sessionId);
          }
          break;

        case "session_loaded":
        case "message_stored":
        case "retry_started":
        case "connected":
          // These events indicate the agent is still active
          break;

        case "game_ready":
          // Game was marked ready - switch from featured games to session preview
          if (event.data.gameId) {
            setHasActiveVersion(true);
            setIsRemixBuilding(false);
            setPreviewRefreshTrigger((prev) => prev + 1);
            setAssetOverrides({});
            setAgentTestState(null);
            playBuildReady();
          }
          if (event.data.gameSlug) setGameSlug(event.data.gameSlug);
          if (event.data.gameTitle) setGameTitle(event.data.gameTitle);
          break;

        case "assets_updated":
          if (event.data?.assets) {
            setAssetOverrides((prev) => ({ ...prev, ...event.data.assets }));
          }
          break;

        case "cover_art_saved": {
          // Cover art was generated and saved - show it in chat
          const { coverImageUrl } = event.data;
          if (coverImageUrl) {
            const imageMessageId = Date.now();
            const imageMessage: ChatMessage = {
              id: imageMessageId,
              role: "assistant",
              content: "",
              toolName: null,
              userMessage: null,
              createdAt: new Date(),
              imageUrl: coverImageUrl,
            };
            setMessages((prev) => [...prev, imageMessage]);
          }
          break;
        }

        case "questions": {
          const { questions } = event.data as QuestionsEventData;
          if (questions?.length) {
            setActiveQuestions({ questions });
          }
          break;
        }

        default:
          break;
      }
    },
    [forceReattachToBottom, syncSession, loadSessions, playBuildReady, queryClient],
  );

  const handleAgentStreamConnect = React.useCallback(() => {
    agentStreamConnectedRef.current = true;

    if (suppressConnectSessionSyncRef.current) {
      return;
    }

    const sessionId = activeSessionIdRef.current;
    if (!sessionId || sessionStateRef.current !== "processing") {
      return;
    }

    // On reconnect we may have missed state updates, so re-sync session state.
    syncSession(sessionId)
      .then(() => {})
      .catch((err) => {
        console.warn("Failed to refresh session after agent stream reconnect:", err);
      });
  }, [syncSession]);

  const handleAgentStreamDisconnect = React.useCallback(() => {
    agentStreamConnectedRef.current = false;
  }, []);

  useAgentSessionUpdates({
    sessionId: activeSessionId,
    onEvent: handleAgentEvent,
    onConnect: handleAgentStreamConnect,
    onDisconnect: handleAgentStreamDisconnect,
    enabled: !!activeSessionId && !isDraftSession,
  });

  interface SendMessageOptions {
    content: string;
    sessionId: LoomSessionId;
    modelKey: LoomAgentModelKey;
    effort?: LoomAgentEffort;
    disableThinking?: boolean;
    role?: "user" | "system";
    attachment?: LoomAttachment;
    metadata?: Pick<LoomMessageMetadata, "questionsData">;
    images?: LoomMessageImage[];
    previewImages?: LoomMessageImage[];
  }

  const sendMessage = async (options: SendMessageOptions) => {
    const {
      content,
      sessionId,
      modelKey,
      effort,
      disableThinking,
      role = "user",
      attachment,
      metadata,
      images,
      previewImages,
    } = options;
    suppressConnectSessionSyncRef.current = true;

    const userMessageId = Date.now();
    const assistantMessageId = userMessageId + 1;
    const streamingAssistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      toolName: null,
      userMessage: null,
      createdAt: new Date(),
    };

    if (role === "user") {
      const optimisticUserMessage: ChatMessage = {
        id: userMessageId,
        role: "user",
        content,
        toolName: null,
        userMessage: null,
        createdAt: new Date(),
        attachedElementLabel: attachment?.label ?? null,
        questionsData: metadata?.questionsData,
        images: previewImages ?? images ?? null,
      };
      setMessages((prev) => [...prev, optimisticUserMessage, streamingAssistantMessage]);
    } else {
      setMessages((prev) => [...prev, streamingAssistantMessage]);
    }

    accumulatedContentRef.current = "";
    currentMessageIdRef.current = assistantMessageId;
    setSessionState("processing");
    setCurrentStep("Thinking about next move...");
    setError(null);

    // Sending a new message should always bring chat back to the bottom.
    forceReattachToBottom();

    try {
      await waitForAgentStreamConnection(sessionId);
      const triggerResult = await orpcClient.loom.triggerAgentTurn({
        sessionId,
        content,
        modelKey,
        effort,
        disableThinking,
        role,
        attachment,
        metadata,
        images,
      });

      // Update game state if game was just created
      if (triggerResult.gameId && !gameId) {
        setGameId(triggerResult.gameId);
        setGameTitle("Building your game...");
      }
    } catch (err) {
      // Don't reset state if we're intentionally stopping to send queued messages
      if (!isStoppingForQueueRef.current) {
        // Check for rate limit errors
        const rateLimit = extractRateLimitExceeded(err);
        if (rateLimit) {
          setRateLimitExceeded(rateLimit);
        } else {
          setLastError({
            message: err instanceof Error ? err.message : "Failed to start agent. Try again?",
            lastUserMessageId: 0,
            recoverable: true,
            timestamp: new Date().toISOString(),
          });
        }
        setMessages((prev) =>
          prev.filter((m) => m.id !== userMessageId && m.id !== assistantMessageId),
        );
        chatThreadRef.current?.clearAssistantStreamingText();
        resetProcessingState();
      }
    } finally {
      suppressConnectSessionSyncRef.current = false;
    }
  };

  React.useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  const getInspectContext = (): { attachment?: { context: string; label: string } } => {
    if (!inspectedElement) return {};
    return {
      attachment: {
        context: formatInspectedElementContext(inspectedElement),
        label: humanLabel(inspectedElement),
      },
    };
  };

  const uploadPendingImages = async (
    sessionId: LoomSessionId,
    images: PendingImage[],
  ): Promise<LoomMessageImage[]> => {
    const uploads = images.map(async (img) => {
      const contentType = img.file.type as "image/jpeg" | "image/png" | "image/gif" | "image/webp";
      const { uploadUrl, imageUrl } = await orpcClient.loom.generateChatImageUploadUrl({
        sessionId,
        contentType,
      });
      await fetch(uploadUrl, {
        method: "PUT",
        body: img.file,
        headers: { "Content-Type": img.file.type },
      });
      return { url: imageUrl, mimeType: img.file.type };
    });
    return Promise.all(uploads);
  };

  const handleSendMessage = async () => {
    const hasContent = inputValue.trim() || pendingImages.length > 0;
    if (!hasContent || sessionState !== "ready") return;

    const content = inputValue.trim();
    const inspectCtx = getInspectContext();
    const imagesToUpload = [...pendingImages];
    setInputValue("");
    setInspectedElement(null);
    setPendingImages([]);

    // Create preview images for immediate optimistic display (don't revoke URLs yet)
    const previewImages: LoomMessageImage[] = imagesToUpload.map((img) => ({
      url: img.preview,
      mimeType: img.file.type,
    }));

    // For draft sessions, we need to create the session first
    if (isDraftSession) {
      setSessionState("processing");

      try {
        const result = await createAndActivateSession({
          modelKey: draftModelKey,
          effort: draftEffort,
          disableThinking: draftDisableThinking,
          agentType: draftAgentType,
        });

        const uploadedImages =
          imagesToUpload.length > 0
            ? await uploadPendingImages(result.sessionId, imagesToUpload)
            : undefined;

        await sendMessage({
          content,
          sessionId: result.sessionId,
          modelKey: result.modelKey as LoomAgentModelKey,
          effort: result.effort as LoomAgentEffort,
          disableThinking: result.disableThinking,
          images: uploadedImages,
          previewImages: previewImages.length > 0 ? previewImages : undefined,
          ...inspectCtx,
        });
      } catch (err) {
        setSessionState("ready");
        setError(err instanceof Error ? err.message : "Failed to create session");
      }
      return;
    }

    // Normal flow for existing sessions
    if (!activeSessionId || !sessionModelKey) return;

    try {
      // Upload images to S3 if any
      const uploadedImages =
        imagesToUpload.length > 0
          ? await uploadPendingImages(activeSessionId, imagesToUpload)
          : undefined;

      await sendMessage({
        content,
        sessionId: activeSessionId,
        modelKey: sessionModelKey,
        effort: sessionEffort || undefined,
        disableThinking: sessionDisableThinking,
        images: uploadedImages,
        previewImages: previewImages.length > 0 ? previewImages : undefined,
        ...inspectCtx,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    }
  };

  const handleImageAttach = (files: File[]) => {
    const newImages = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setPendingImages((prev) => [...prev, ...newImages]);
  };

  const handleImageDismiss = (index: number) => {
    setPendingImages((prev) => {
      const img = prev[index];
      if (img) {
        URL.revokeObjectURL(img.preview);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.types.includes("Files")) {
      setIsDraggingImage(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const relatedTarget = e.relatedTarget as Node | null;
    if (!e.currentTarget.contains(relatedTarget)) {
      setIsDraggingImage(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (files.length > 0) {
      handleImageAttach(files);
    }
  };

  const handleRetry = async () => {
    if (!activeSessionId || !lastError?.recoverable || !sessionModelKey) return;

    setSessionState("processing");
    setCurrentStep("Retrying...");
    setError(null);
    setLastError(null);

    const assistantMessageId = Date.now();
    const streamingAssistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      toolName: null,
      userMessage: null,
      createdAt: new Date(),
    };
    setMessages((prev) => [...prev, streamingAssistantMessage]);

    accumulatedContentRef.current = "";
    currentMessageIdRef.current = assistantMessageId;

    try {
      await waitForAgentStreamConnection(activeSessionId);
      await orpcClient.loom.triggerAgentRetry({
        sessionId: activeSessionId,
      });
    } catch (err) {
      setLastError({
        message: err instanceof Error ? err.message : "Retry failed. Try again?",
        lastUserMessageId: 0,
        recoverable: true,
        timestamp: new Date().toISOString(),
      });
      resetProcessingState();
      // Sync session to get fresh lastError state
      await syncSession(activeSessionId);
    }
  };

  const handleStop = async () => {
    if (!activeSessionId) return;

    try {
      await orpcClient.loom.stopAgent({ sessionId: activeSessionId });
      resetProcessingState();
      // Sync session to get current state
      await syncSession(activeSessionId);
    } catch (err) {
      console.error("Failed to stop agent:", err);
    }
  };

  // SDK version mismatch detection
  const [sdkVersionStale, setSdkVersionStale] = React.useState(false);
  const [isCheckingSdkVersion, setIsCheckingSdkVersion] = React.useState(false);
  const [isResyncingSdk, setIsResyncingSdk] = React.useState(false);

  React.useEffect(() => {
    if (!activeSessionId) {
      setSdkVersionStale(false);
      setIsCheckingSdkVersion(false);
      return;
    }
    let cancelled = false;
    setIsCheckingSdkVersion(true);
    (async () => {
      try {
        const { serverVersion, gameSdkVersion, hasGame } = await orpcClient.loom.getSdkVersions({
          sessionId: activeSessionId,
        });
        if (cancelled) return;
        const isStale = hasGame && gameSdkVersion != null && gameSdkVersion !== serverVersion;
        setSdkVersionStale(isStale);
      } catch {
        // Silently ignore — sandbox may not exist yet for new sessions
      } finally {
        if (!cancelled) setIsCheckingSdkVersion(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSessionId]);

  const handleResyncSdk = async () => {
    if (!activeSessionId) return;
    setIsResyncingSdk(true);
    try {
      const result = await orpcClient.loom.resyncSandbox({ sessionId: activeSessionId });

      if (result.error) {
        toast.warning(result.error);
      } else if (result.previousSdkVersion === result.latestVersion) {
        toast.info("Already up to date");
      } else if (!result.agentTriggered) {
        toast.success(
          `Updated v${result.previousSdkVersion ?? "0.0.0"} → v${result.latestVersion}. Test your game in the preview and publish when ready.`,
        );
      }

      setSdkVersionStale(false);
    } catch (err) {
      console.error("Failed to update game version:", err);
      toast.error("Failed to update game version");
    } finally {
      setIsResyncingSdk(false);
    }
  };

  const handleQueueMessage = (content: string) => {
    const newQueuedMessage: QueuedMessage = {
      id: Date.now(),
      content,
    };
    setQueuedMessages((prev) => [...prev, newQueuedMessage]);
    setInputValue("");
  };

  const handleRemoveFromQueue = (id: number) => {
    setQueuedMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmitAnswers = React.useCallback(
    (answers: string[]) => {
      if (!activeQuestions) return;

      // Synthesize user message with all Q&A pairs
      const synthesizedContent = activeQuestions.questions
        .map((q, i) => `${i + 1}. ${q.question}\n   → ${answers[i]}`)
        .join("\n\n");

      // Send the synthesized message to the agent with questionsData metadata
      const sessionId = activeSessionIdRef.current;
      if (sessionId && sessionModelKey) {
        sendMessageRef.current({
          content: synthesizedContent,
          sessionId,
          modelKey: sessionModelKey,
          effort: sessionEffort || undefined,
          disableThinking: sessionDisableThinking,
          metadata: {
            questionsData: {
              questions: activeQuestions.questions,
              answers,
            },
          },
        });
      }

      // Clear activeQuestions since data is now persisted in message
      setActiveQuestions(null);
    },
    [activeQuestions, sessionModelKey, sessionEffort, sessionDisableThinking],
  );

  const handleSendNow = async (id: number) => {
    if (!activeSessionId || !sessionModelKey) return;

    const message = queuedMessages.find((m) => m.id === id);
    if (!message) return;

    // Remove this specific message from queue
    setQueuedMessages((prev) => prev.filter((m) => m.id !== id));

    // Stop agent if processing
    if (sessionState === "processing" || sessionState === "generating") {
      try {
        isStoppingForQueueRef.current = true;
        await orpcClient.loom.stopAgent({ sessionId: activeSessionId });
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch {
        // Ignore stop errors
      }
    }

    // Send the message
    try {
      await sendMessage({
        content: message.content,
        sessionId: activeSessionId,
        modelKey: sessionModelKey,
        effort: sessionEffort || undefined,
        disableThinking: sessionDisableThinking,
      });
    } finally {
      isStoppingForQueueRef.current = false;
      sendQueuedMessages(activeSessionId);
    }
  };

  const handleSendNextQueued = async () => {
    if (!activeSessionId || !sessionModelKey || queuedMessages.length === 0) return;

    // Take the first message from the queue
    const [firstMessage, ...remainingMessages] = queuedMessages;
    setQueuedMessages(remainingMessages);

    // Stop agent if processing
    if (sessionState === "processing" || sessionState === "generating") {
      try {
        isStoppingForQueueRef.current = true;
        await orpcClient.loom.stopAgent({ sessionId: activeSessionId });
        await new Promise((resolve) => setTimeout(resolve, 100));
      } catch {
        // Ignore stop errors
      }
    }

    // Send the first message only
    try {
      await sendMessage({
        content: firstMessage.content,
        sessionId: activeSessionId,
        modelKey: sessionModelKey,
        effort: sessionEffort || undefined,
        disableThinking: sessionDisableThinking,
      });
    } finally {
      isStoppingForQueueRef.current = false;
      sendQueuedMessages(activeSessionId);
    }
  };

  // ==========================================================================
  // VIEW COMPONENTS
  // ==========================================================================

  const handleViewModeChange = React.useCallback(
    (mode: ViewMode) => {
      if (mode === "game" && viewMode !== "game" && gameId) {
        setPreviousViewMode(viewMode);
      }
      // Sync session when entering chat to get latest persisted messages
      if (mode === "chat" && viewMode !== "chat" && activeSessionIdRef.current) {
        syncSession(activeSessionIdRef.current);
      }
      setViewMode(mode);
    },
    [gameId, setViewMode, viewMode, syncSession],
  );

  const chatInput = (
    <ChatInput
      inputValue={inputValue}
      onInputChange={setInputValue}
      onSend={handleSendMessage}
      onRetry={handleRetry}
      onStop={handleStop}
      viewMode={viewMode}
      onViewModeChange={handleViewModeChange}
      sessionState={sessionState}
      error={error}
      lastError={lastError}
      hasActiveSession={!!activeSessionId || isDraftSession}
      hasGame={!!gameId && hasActiveVersion}
      isMobile={isMobile}
      isDraftSession={isDraftSession}
      sessionUsageSnapshot={sessionUsageSnapshot}
      modelKey={sessionModelKey}
      queuedMessages={queuedMessages}
      onQueueMessage={handleQueueMessage}
      onRemoveFromQueue={handleRemoveFromQueue}
      onSendNow={handleSendNow}
      onSendNextQueued={handleSendNextQueued}
      sdkVersionStale={sdkVersionStale}
      isCheckingSdkVersion={isCheckingSdkVersion}
      isResyncingSdk={isResyncingSdk}
      onResyncSdk={handleResyncSdk}
      inspectedElement={inspectedElement}
      onDismissInspectedElement={() => setInspectedElement(null)}
      pendingImages={pendingImages}
      onImageAttach={handleImageAttach}
      onImageDismiss={handleImageDismiss}
      codeWorkInProgress={!devMode && buildStage != null && buildStage !== "ready"}
    />
  );

  // Model indicator for active session (admin only)
  const modelIndicator = userIsAdmin && sessionModelKey && (
    <div
      className={`text-xs text-muted-foreground px-4 py-1.5 flex items-center justify-center gap-2`}
    >
      <span>Model: {LOOM_AGENT_MODEL_LABELS[sessionModelKey]}</span>
      {activeSessionId && (
        <div className="flex items-center gap-1">
          <span>Agent:</span>
          <span>AI SDK Loom Agent</span>
        </div>
      )}
      {userIsAdmin &&
        !sessionDisableThinking &&
        sessionEffort &&
        sessionModelKey === "CLAUDE_4_6_OPUS" && (
          <span className="text-blue-400 font-medium">
            [thinking: {LOOM_AGENT_EFFORT_LABELS[sessionEffort]}]
          </span>
        )}
      {userIsAdmin && sessionDisableThinking && (
        <span className="text-orange-400 font-medium">[thinking: disabled]</span>
      )}
      {userIsAdmin && activeSessionId && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={toggleDevMode}
          className={`px-1 py-0 ${devMode ? "text-amber-400 hover:text-amber-400" : "text-muted-foreground/50 hover:text-muted-foreground"}`}
        >
          [DEV]
        </Button>
      )}
    </div>
  );

  const dataView = (
    <div className="flex flex-col h-full">
      <div className="flex-1 min-h-0">
        {activeSessionId && (
          <ContentViewer sessionId={activeSessionId} onPlaytestDate={handlePlaytestDate} />
        )}
      </div>
      {chatInput}
    </div>
  );

  const handleAddToChat = React.useCallback(
    (message: string) => {
      setInputValue(message);
      handleViewModeChange("chat");
    },
    [handleViewModeChange],
  );

  const assetsView = (
    <div className="flex flex-col h-full">
      <div
        className={`flex-1 min-h-0 overflow-y-auto p-4 ${!(gameId && gameSlug) ? "flex items-center justify-center" : ""}`}
      >
        {gameId && gameSlug ? (
          <AssetGrid
            gameId={gameId}
            gameSlug={gameSlug}
            isMobile={isMobile}
            onAddToChat={handleAddToChat}
            activeSubTab={assetSubTab}
            onActiveSubTabChange={setAssetSubTab}
            onStartScreenConfigSaved={() => setStartScreenRefreshKey((prev) => prev + 1)}
          />
        ) : (
          <EmptyState
            icon={<Image className="w-12 h-12" />}
            title="No game yet"
            description="Once a game is created in this session, you can manage its assets here."
          />
        )}
      </div>
      {chatInput}
    </div>
  );

  const publishView = (
    <PublishView gameId={gameId} gameSlug={gameSlug} onAddToChat={handleAddToChat}>
      {chatInput}
    </PublishView>
  );

  const emptyState = (
    <div className="flex items-center justify-center p-8">
      <div className="text-center">
        <MessageSquare className={`w-16 h-16 mx-auto mb-4 text-muted-foreground/50`} />
        <h2 className={`text-xl font-bold text-foreground mb-2`}>Starting chat...</h2>
      </div>
    </div>
  );

  // Validate view state - redirect if invalid
  if (viewMode === "game" && activeSessionId && !gameId) {
    toast.error("This session has no game yet");
    return (
      <Navigate
        to="/sessions/$id/$tab"
        params={{ id: String(activeSessionId), tab: "chat" }}
        replace
      />
    );
  }

  if (viewMode !== "chat" && !activeSessionId && !isDraftSession) {
    toast.error("No session selected");
    return <Navigate to="/sessions/$id/$tab" params={{ id: "new", tab: "chat" }} replace />;
  }

  const activeContentViewMode =
    viewMode === "game" ? (previousViewMode === "game" ? "chat" : previousViewMode) : viewMode;

  const mainContent = (() => {
    if (activeContentViewMode === "data" && activeSessionId) return dataView;
    if (activeContentViewMode === "assets" && activeSessionId) return assetsView;
    if (activeContentViewMode === "publish" && activeSessionId) return publishView;
    if (activeSessionId || isDraftSession) {
      return (
        <div
          className="flex flex-col absolute inset-0"
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <ChatThread
            ref={chatThreadRef}
            messages={messages}
            sessionState={sessionState}
            currentStep={currentStep}
            devMode={devMode}
            inProgressToolId={inProgressToolId}
            isStreamingText={isStreamingText}
            hasCompletedBuild={hasCompletedBuild}
            onNearBottomChange={handleNearBottomChange}
            onScrollToBottom={() => forceReattachToBottom()}
            activeQuestions={activeQuestions}
            onSubmitAnswers={handleSubmitAnswers}
            buildStage={buildStage}
          />
          {activeSessionId &&
            gameId &&
            gameSlug &&
            hasActiveVersion &&
            (gameStatus === "built" || gameStatus === "published") && (
              <NextSteps
                sessionId={activeSessionId}
                gameId={gameId}
                gameSlug={gameSlug}
                onViewModeChange={handleViewModeChange}
                onCoverArtAddToChat={handleAddToChat}
              />
            )}
          {chatInput}
          {modelIndicator}
          {isDraggingImage && (
            <div className="absolute inset-0 bg-primary/10 border-2 border-dashed border-primary rounded-lg flex items-center justify-center z-50 pointer-events-none">
              <span className="text-primary font-medium">Drop image here</span>
            </div>
          )}
        </div>
      );
    }
    return emptyState;
  })();

  // Dialogs
  const feedbackMetadata = {
    sessionId: activeSessionId,
    gameId,
    matchId: null as number | null,
    matchState: null as Record<string, unknown> | null,
    renderer: (isMobile ? "mweb" : "web") as "web" | "mweb",
    viewMode,
  };

  const dialogs = (
    <>
      <NewSessionDialog
        isOpen={showNewSessionDialog}
        onClose={() => setShowNewSessionDialog(false)}
        onSubmit={handleNewSession}
        defaultModelKey={STUDIO_DEFAULT_MODEL}
      />
      <DeleteSessionDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && handleDeleteSession(deleteTarget)}
        sessionTitle={deleteTarget?.title || ""}
      />
      <FeedbackDialog
        isOpen={showFeedbackDialog}
        onClose={() => setShowFeedbackDialog(false)}
        metadata={feedbackMetadata}
      />
      <RateLimitDialog
        rateLimitExceeded={rateLimitExceeded}
        onClose={() => setRateLimitExceeded(null)}
      />
    </>
  );

  // ==========================================================================
  // MOBILE LAYOUT
  // ==========================================================================
  if (isMobile) {
    const mobileNavControls = (closeSheet: () => void) => (
      <div className="space-y-4">
        <SessionSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          onSelectSession={(id) => {
            loadSession(id);
            closeSheet();
          }}
          onNewSession={() => {
            if (userIsAdmin) {
              setShowNewSessionDialog(true);
            } else {
              handleNewSession(STUDIO_DEFAULT_MODEL);
            }
            closeSheet();
          }}
          onDeleteSession={setDeleteTarget}
          onFeedback={() => {
            setShowFeedbackDialog(true);
            closeSheet();
          }}
          searchQuery={sessionSearchQuery}
          onSearchChange={handleSessionSearchChange}
          hasMore={hasMoreSessions}
          onLoadMore={handleLoadMoreSessions}
          isLoadingMore={isLoadingMoreSessions}
          isSearching={isSearchingSessions}
          collapsible
          buttonsPosition="bottom"
        />
      </div>
    );

    if (viewMode === "game" && gameId && hasActiveVersion) {
      return (
        <>
          {dialogs}
          <Dialog open onOpenChange={(open) => !open && handleBackFromGame()}>
            <DialogContent className={playDialogContentClassName(true)} showCloseButton={false}>
              <PlayViewportContainer>
                <GamePlayer
                  key={activeSessionId ?? "draft"}
                  gameId={gameId}
                  slug={gameSlug ?? undefined}
                  gameTitle={gameTitle ?? undefined}
                  minPlayers={minPlayers ?? 1}
                  maxPlayers={maxPlayers ?? undefined}
                  gameDescription={gameDescription}
                  studioConfig={{
                    targetDate: playtestTargetDate,
                    bundleRefreshTrigger: previewRefreshTrigger,
                    assetOverrides,
                    agentTestState,
                    gameStatus,
                    onMatchStart: () => setAgentTestState(null),
                    onElementInspected: setInspectedElement,
                    previewGameVersionId: previewVersionId,
                    versionHistoryOpen,
                    onToggleVersionHistory: () => setVersionHistoryOpen((prev) => !prev),
                  }}
                  embedded
                  studioMobileOnBack={handleBackFromGame}
                />
              </PlayViewportContainer>
              <Sheet open={versionHistoryOpen} onOpenChange={setVersionHistoryOpen}>
                <SheetContent side="bottom" className="max-h-[70vh] p-0">
                  <div className="p-4 pb-2 border-b">
                    <h3 className="text-sm font-medium">Version History</h3>
                  </div>
                  <div className="overflow-auto flex-1">
                    <VersionHistoryPanel
                      gameId={gameId}
                      previewVersionId={previewVersionId}
                      onPreviewVersion={setPreviewVersionId}
                      onExitPreview={() => setPreviewVersionId(null)}
                      onVersionRestored={() => {
                        setPreviewVersionId(null);
                        setPreviewRefreshTrigger((prev) => prev + 1);
                        setVersionHistoryOpen(false);
                      }}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            </DialogContent>
          </Dialog>
        </>
      );
    }

    return (
      <>
        {dialogs}
        <MobileAppShell
          variant="page"
          navControls={mobileNavControls}
          hideNavTabs={!userIsAdmin}
          isGameMode={false}
          hasGame={!!gameId && hasActiveVersion}
          onToggleGameMode={handleToggleGameMode}
          isNavOpen={isLocalNavSheetOpen}
          onNavOpenChange={handleNavSheetOpenChange}
        >
          <div>{mainContent}</div>
        </MobileAppShell>
      </>
    );
  }

  // ==========================================================================
  // DESKTOP LAYOUT
  // ==========================================================================
  const showPreviewFocus = viewMode === "game" && !!gameId && hasActiveVersion;
  const showPreviewPanel = activeSessionId || isDraftSession;
  const handleNewSessionAction = () => {
    if (userIsAdmin) {
      setShowNewSessionDialog(true);
    } else {
      handleNewSession(STUDIO_DEFAULT_MODEL);
    }
  };

  return (
    <>
      {dialogs}
      <div className="flex absolute inset-0 overflow-hidden">
        <div
          className={`shrink-0 border-r border-border bg-card flex flex-col transition-[width] duration-200 ${
            isSidebarCollapsed ? "w-12" : "w-64"
          }`}
        >
          {isSidebarCollapsed ? (
            <div className="flex flex-col items-center py-3 gap-2">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                className="text-muted-foreground hover:text-foreground"
                title="Expand sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={handleNewSessionAction}
                className="text-muted-foreground hover:text-foreground"
                title="New session"
              >
                <Plus className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                className="text-muted-foreground hover:text-foreground"
                title="Search sessions"
              >
                <Search className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <SessionSidebar
              sessions={sessions}
              activeSessionId={activeSessionId}
              onSelectSession={loadSession}
              onNewSession={handleNewSessionAction}
              onDeleteSession={setDeleteTarget}
              searchQuery={sessionSearchQuery}
              onSearchChange={handleSessionSearchChange}
              hasMore={hasMoreSessions}
              onLoadMore={handleLoadMoreSessions}
              isLoadingMore={isLoadingMoreSessions}
              isSearching={isSearchingSessions}
              headerAction={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  className="shrink-0 text-muted-foreground hover:text-foreground"
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </Button>
              }
            />
          )}
        </div>
        {!showPreviewFocus && <div className="flex-1 min-w-0 relative">{mainContent}</div>}
        {/* Preview panel - shows game preview, publish preview, start screen preview, or featured games */}
        {showPreviewPanel && (
          <div
            className={
              showPreviewFocus
                ? "flex-1 min-w-0 border-l border-border"
                : "w-[800px] shrink-0 border-l border-border"
            }
          >
            {viewMode === "publish" ? (
              <PublishPreviewPanel gameSlug={gameSlug} />
            ) : viewMode === "assets" && assetSubTab === "start-screen" ? (
              <div className="flex flex-col">
                <PreviewControlsToolbar
                  selectedDevice={startScreenPreviewDevice}
                  onDeviceChange={setStartScreenPreviewDevice}
                  browserType={startScreenPreviewBrowserType}
                  onBrowserTypeChange={setStartScreenPreviewBrowserType}
                  players={[]}
                  viewingPlayer={1}
                  playerCount={startScreenPreviewPlayerCount}
                  onPlayerCountChange={setStartScreenPreviewPlayerCount}
                  minPlayers={minPlayers ?? 1}
                  maxPlayers={maxPlayers ?? 1}
                  onRestart={() => setStartScreenRefreshKey((prev) => prev + 1)}
                  isLoading={false}
                  gameId={gameId}
                  onLobbyMatchStart={(result) => handleLobbyMatchStart(result.matchId)}
                  tutorialMode={startScreenTutorialMode}
                  onTutorialModeChange={setStartScreenTutorialMode}
                  enabledBotPlayerIds={startScreenBotPlay.botSlots}
                  onBotToggle={handleStartScreenBotToggle}
                />
                <div className="flex-1 min-h-0 relative">
                  <IframePreview
                    key={startScreenRefreshKey}
                    deviceWidth={startScreenPreviewDevice.width}
                    deviceHeight={startScreenPreviewDevice.height}
                    playerId={1}
                    playerNames={{}}
                    events={[]}
                    isLoading={false}
                    isGameComplete={false}
                    assetMap={new Map()}
                    showBrowserChrome={startScreenPreviewBrowserType !== "none"}
                    browserType={startScreenPreviewBrowserType}
                    tutorialMode={startScreenTutorialMode}
                    preMatch={{
                      screen: "start",
                      gameTitle: gameTitle ?? undefined,
                      description: gameDetailsForPreview?.subtitle || gameDescription?.goal,
                      quickRules:
                        gameDetailsForPreview?.gameDescription?.gameplay?.slice(0, 3) ??
                        gameDescription?.gameplay?.slice(0, 3),
                      winCondition:
                        gameDetailsForPreview?.gameDescription?.end ?? gameDescription?.end,
                      dailyDate: new Date().toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      }),
                      gameDescription,
                      titleAnimationClass: startScreenTitleAnimClass,
                      buttonAnimationClass: startScreenButtonAnimClass,
                    }}
                    onAction={() => {}}
                    onRestart={() => {}}
                  />
                </div>
              </div>
            ) : hasActiveVersion && !isRemixBuilding ? (
              <GamePlayer
                key={activeSessionId ?? "draft"}
                gameId={gameId ?? undefined}
                slug={gameSlug ?? undefined}
                gameTitle={gameTitle ?? undefined}
                minPlayers={minPlayers ?? 1}
                maxPlayers={maxPlayers ?? undefined}
                leaderboardMode={leaderboardMode}
                isDaily={playStyle === "daily"}
                gameDescription={gameDescription}
                studioConfig={{
                  targetDate: playtestTargetDate,
                  bundleRefreshTrigger: previewRefreshTrigger,
                  assetOverrides,
                  agentTestState,
                  gameStatus,
                  onMatchStart: () => setAgentTestState(null),
                  onResetPlayData: gameStatus !== "published" ? handleResetPlayData : undefined,
                  onElementInspected: setInspectedElement,
                  previewGameVersionId: previewVersionId,
                  versionHistoryOpen,
                  onToggleVersionHistory: () => setVersionHistoryOpen((prev) => !prev),
                  onRefreshSandbox: userIsAdmin ? handleResyncSdk : undefined,
                  isRefreshingSandbox: isResyncingSdk,
                }}
                sideSlot={
                  versionHistoryOpen && gameId ? (
                    <VersionHistoryPanel
                      gameId={gameId}
                      previewVersionId={previewVersionId}
                      onPreviewVersion={setPreviewVersionId}
                      onExitPreview={() => setPreviewVersionId(null)}
                      onVersionRestored={() => {
                        setPreviewVersionId(null);
                        setPreviewRefreshTrigger((prev) => prev + 1);
                      }}
                    />
                  ) : undefined
                }
                embedded
              />
            ) : (
              <FeaturedGamesPreview hasStartedBuilding={messages.length > 0 || isRemixBuilding} />
            )}
          </div>
        )}
      </div>
    </>
  );
}
