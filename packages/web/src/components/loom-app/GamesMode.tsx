import type { LeaderboardMode, PlayStyle } from "@fifth-door/loom";
import { DEVICE_PRESETS, type DevicePreset } from "@fifth-door/loom-renderer";
import type { GameDescription } from "@fifth-door/schemas";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, Info } from "lucide-react";
import React from "react";
import { PageContainer } from "@/components/ui/page-container";
import { useIsMobile } from "@/hooks/use-mobile";
import { useBotPlay } from "@/hooks/useBotPlay";
import { orpcClient } from "@/lib/api";
import { useAppShell } from "./AppShellContext";
import { GameControls, type GameControlsState, GamePlayer } from "./GamePlayer";
import { MobileNavSheet } from "./MobileNavSheet";
import { SectionLabel, SelectButton } from "./primitives";
import type { BrowserType } from "./studio/IframePreview";
import { PreviewControlsToolbar } from "./studio/PreviewControlsToolbar";

interface ExampleGame {
  slug: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  description: GameDescription | null;
  isReferenceGame: boolean;
  leaderboardMode: LeaderboardMode | null;
  playStyle: PlayStyle | null;
  showVictoryScreen?: boolean;
}

// --- GamesMode ---

interface GamesModeProps {
  slug?: string;
}

export function GamesMode({ slug }: GamesModeProps) {
  const { isNavSheetOpen, setNavSheetOpen } = useAppShell();
  const navigate = useNavigate();

  const [games, setGames] = React.useState<ExampleGame[]>([]);
  const selectedSlug = slug ?? null;
  const [gameControlsState, setGameControlsState] = React.useState<GameControlsState | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [tutorialMode, setTutorialMode] = React.useState(false);

  const setSelectedSlug = React.useCallback(
    (newSlug: string | null) => {
      navigate({
        to: "/examples",
        search: newSlug ? { slug: newSlug } : {},
        replace: true,
      });
    },
    [navigate],
  );

  const selectedGame = games.find((g) => g.slug === selectedSlug);

  const hasAutoSelected = React.useRef(false);

  React.useEffect(() => {
    const loadGames = async () => {
      try {
        const gamesList = await orpcClient.loom.listExampleGames();
        setGames(gamesList as ExampleGame[]);

        if (!hasAutoSelected.current && !slug && gamesList.length > 0) {
          hasAutoSelected.current = true;
          setSelectedSlug(gamesList[0].slug);
        }
      } catch {
        setGames([]);
      } finally {
        setLoading(false);
      }
    };
    loadGames();
  }, [slug, setSelectedSlug]);

  const handleSelectGame = React.useCallback(
    (gameSlug: string) => {
      setSelectedSlug(gameSlug);
    },
    [setSelectedSlug],
  );

  const handleCloseSheet = React.useCallback(() => {
    setNavSheetOpen(false);
  }, [setNavSheetOpen]);

  return (
    <>
      <PageContainer className="min-h-0 max-w-none px-0 py-0">
        <div className="h-full font-body flex flex-col md:flex-row relative">
          <GamesDesktopSidebar>
            <GamesNavControls
              games={games}
              selectedSlug={selectedSlug}
              onSelectGame={handleSelectGame}
              gameControlsState={gameControlsState}
              loading={loading}
            />
          </GamesDesktopSidebar>

          <GamesContentArea
            selectedGame={selectedGame}
            selectedSlug={selectedSlug}
            gameControlsState={gameControlsState}
            onControlsReady={setGameControlsState}
            tutorialMode={tutorialMode}
            onTutorialModeChange={setTutorialMode}
          />
        </div>
      </PageContainer>

      <MobileNavSheet isOpen={isNavSheetOpen} onOpenChange={setNavSheetOpen}>
        <GamesNavControls
          games={games}
          selectedSlug={selectedSlug}
          onSelectGame={handleSelectGame}
          gameControlsState={gameControlsState}
          loading={loading}
          onAfterAction={handleCloseSheet}
        />
      </MobileNavSheet>
    </>
  );
}

// --- GamesNavControls ---

interface GamesNavControlsProps {
  games: ExampleGame[];
  selectedSlug: string | null;
  onSelectGame: (slug: string) => void;
  gameControlsState: GameControlsState | null;
  loading: boolean;
  onAfterAction?: () => void;
}

function GamesNavControls({
  games,
  selectedSlug,
  onSelectGame,
  gameControlsState,
  loading,
  onAfterAction,
}: GamesNavControlsProps) {
  const referenceGames = games.filter((g) => g.isReferenceGame);
  const testGames = games.filter((g) => !g.isReferenceGame);

  const testExplainer = (
    <div className="text-xs text-muted-foreground p-3 rounded-lg bg-muted">
      <div className="flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          Test games are not included as agent references but used for testing specific
          functionality.
        </p>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {referenceGames.length > 0 && (
        <div className="space-y-2">
          <SectionLabel>Reference Games</SectionLabel>
          <div className="space-y-1">
            {referenceGames.map((game) => (
              <SelectButton
                key={game.slug}
                isActive={selectedSlug === game.slug}
                onClick={() => {
                  onSelectGame(game.slug);
                  onAfterAction?.();
                }}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className={`w-4 h-4 text-primary shrink-0`} />
                  <span className="truncate">{game.name}</span>
                </div>
              </SelectButton>
            ))}
          </div>
        </div>
      )}

      {testGames.length > 0 && (
        <div className="space-y-2">
          <SectionLabel>Test Games</SectionLabel>
          {testExplainer}
          <div className="space-y-1">
            {testGames.map((game) => (
              <SelectButton
                key={game.slug}
                isActive={selectedSlug === game.slug}
                onClick={() => {
                  onSelectGame(game.slug);
                  onAfterAction?.();
                }}
              >
                <div className="flex items-center gap-2">
                  <BookOpen className={`w-4 h-4 text-primary shrink-0`} />
                  <span className="truncate">{game.name}</span>
                </div>
              </SelectButton>
            ))}
          </div>
        </div>
      )}

      {referenceGames.length === 0 && testGames.length === 0 && !loading && (
        <p className={`text-sm text-muted-foreground px-2`}>No games found</p>
      )}

      {gameControlsState && (
        <div className="md:hidden">
          <GameControls state={gameControlsState} onAfterAction={onAfterAction} hideShare />
        </div>
      )}
    </div>
  );
}

// --- GamesDesktopSidebar ---

interface GamesDesktopSidebarProps {
  children: React.ReactNode;
}

function GamesDesktopSidebar({ children }: GamesDesktopSidebarProps) {
  return (
    <div className="hidden md:flex w-64 shrink-0 border-r border-border bg-card flex-col">
      <div className="flex-1 overflow-y-auto p-2">{children}</div>
    </div>
  );
}

// --- GamesContentArea ---

interface GamesContentAreaProps {
  selectedGame: ExampleGame | undefined;
  selectedSlug: string | null;
  gameControlsState: GameControlsState | null;
  onControlsReady: (state: GameControlsState | null) => void;
  tutorialMode: boolean;
  onTutorialModeChange: (enabled: boolean) => void;
}

function GamesContentArea({
  selectedGame,
  selectedSlug,
  gameControlsState,
  onControlsReady,
  tutorialMode,
  onTutorialModeChange,
}: GamesContentAreaProps) {
  const isMobile = useIsMobile();
  const [selectedDevice, setSelectedDevice] = React.useState<DevicePreset>(
    DEVICE_PRESETS.find((d) => d.name === "iPhone 16") ?? DEVICE_PRESETS[0],
  );
  const [browserType, setBrowserType] = React.useState<BrowserType>("safari");
  const [playerCount, setPlayerCount] = React.useState(selectedGame?.minPlayers ?? 1);

  // Local bot slots state (used before match starts, then passed to startExampleMatch)
  const [localBotSlots, setLocalBotSlots] = React.useState<number[]>(() =>
    Array.from({ length: Math.max(0, (selectedGame?.minPlayers ?? 1) - 1) }, (_, i) => i + 2),
  );

  // Derive viewingPlayer from GamePlayer's state (single source of truth)
  const viewingPlayer = gameControlsState?.viewingPlayer ?? 1;

  // Reset player count, bot slots, and game state when game changes
  React.useEffect(() => {
    if (selectedGame) {
      setPlayerCount(selectedGame.minPlayers);
      setLocalBotSlots(
        Array.from({ length: Math.max(0, selectedGame.minPlayers - 1) }, (_, i) => i + 2),
      );
      onControlsReady(null);
    }
  }, [selectedGame, onControlsReady]);

  const handlePlayerCountChange = React.useCallback((count: number) => {
    setPlayerCount(count);
    setLocalBotSlots(Array.from({ length: Math.max(0, count - 1) }, (_, i) => i + 2));
  }, []);

  // Generate players array based on playerCount for the toolbar
  const toolbarPlayers = React.useMemo(
    () =>
      Array.from({ length: playerCount }, (_, i) => ({
        slot: i + 1,
        username: `Player ${i + 1}`,
        playerType: "local" as const,
      })),
    [playerCount],
  );

  const handlePlayerSwitch = React.useCallback(
    (slot: number) => {
      gameControlsState?.onPlayerSwitch?.(slot);
    },
    [gameControlsState],
  );

  const matchId = gameControlsState?.matchId ?? null;

  const botPlay = useBotPlay({
    matchId,
    enabled: !!matchId,
  });

  // Clamp player count to game's valid range (handles stale state when switching games)
  const minP = selectedGame?.minPlayers ?? 1;
  const maxP = selectedGame?.maxPlayers ?? minP;
  const effectivePlayerCount = Math.min(Math.max(playerCount, minP), maxP);
  const isStateStale = playerCount !== effectivePlayerCount;

  // Track if player count or game just changed (match will restart, use localBotSlots for new match)
  const prevPlayerCountRef = React.useRef(effectivePlayerCount);
  const prevSlugRef = React.useRef(selectedSlug);
  const playerCountChanged = effectivePlayerCount !== prevPlayerCountRef.current;
  const gameChanged = selectedSlug !== prevSlugRef.current;
  React.useEffect(() => {
    prevPlayerCountRef.current = effectivePlayerCount;
    prevSlugRef.current = selectedSlug;
  }, [effectivePlayerCount, selectedSlug]);

  // Use API bot slots only when match is active AND player count/game hasn't changed.
  // When player count or game changes, localBotSlots has the correct defaults.
  const effectiveBotSlots =
    matchId && !playerCountChanged && !gameChanged
      ? botPlay.botSlots
      : isStateStale
        ? Array.from({ length: Math.max(0, effectivePlayerCount - 1) }, (_, i) => i + 2)
        : localBotSlots;

  const handleBotToggle = React.useCallback(
    (playerId: number, enabled: boolean) => {
      if (matchId) {
        botPlay.setBotStatus(playerId, enabled);
      } else {
        setLocalBotSlots((prev) =>
          enabled
            ? [...prev, playerId].sort((a, b) => a - b)
            : prev.filter((id) => id !== playerId),
        );
      }
    },
    [matchId, botPlay],
  );

  const gamePlayer =
    selectedSlug && selectedGame ? (
      <div key={selectedSlug} className="h-full">
        <GamePlayer
          slug={selectedSlug}
          gameTitle={selectedGame.name}
          minPlayers={selectedGame.minPlayers}
          maxPlayers={selectedGame.maxPlayers}
          playerCount={effectivePlayerCount}
          gameDescription={selectedGame.description}
          leaderboardMode={selectedGame.leaderboardMode}
          isDaily={selectedGame.playStyle === "daily"}
          showVictoryScreen={selectedGame.showVictoryScreen}
          embedded
          onControlsReady={onControlsReady}
          deviceWidth={selectedDevice.width}
          deviceHeight={selectedDevice.height}
          showBrowserChrome={browserType !== "none"}
          browserType={browserType}
          tutorialMode={tutorialMode}
          onTutorialModeChange={onTutorialModeChange}
          botSlots={effectiveBotSlots}
        />
      </div>
    ) : null;

  const emptyState = (
    <div className="h-full flex items-center justify-center">
      <p className="text-muted-foreground">Select a game to play</p>
    </div>
  );

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col">
      {isMobile ? (
        // Mobile: GamePlayer (MobileStateRenderer) handles full mobile UI
        // including MobileViewport, GameMenuDrawer, resign, rules
        (gamePlayer ?? emptyState)
      ) : (
        // Desktop: Centered toolbar above simulator
        <div className="flex-1 min-h-0 flex flex-col items-center">
          <div className="py-3">
            <PreviewControlsToolbar
              variant="floating"
              selectedDevice={selectedDevice}
              onDeviceChange={setSelectedDevice}
              browserType={browserType}
              onBrowserTypeChange={setBrowserType}
              players={toolbarPlayers}
              viewingPlayer={viewingPlayer}
              onPlayerSwitch={handlePlayerSwitch}
              playerCount={playerCount}
              onPlayerCountChange={handlePlayerCountChange}
              minPlayers={selectedGame?.minPlayers}
              maxPlayers={selectedGame?.maxPlayers}
              onRestart={gameControlsState?.onRestart}
              showRestart={true}
              showPlayerSelector={true}
              tutorialMode={tutorialMode}
              onTutorialModeChange={onTutorialModeChange}
              enabledBotPlayerIds={effectiveBotSlots}
              onBotToggle={handleBotToggle}
            />
          </div>
          <div className="flex-1 min-h-0 w-full">{gamePlayer ?? emptyState}</div>
        </div>
      )}
    </div>
  );
}
