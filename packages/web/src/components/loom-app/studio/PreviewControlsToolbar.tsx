import type { DevicePreset } from "@fifth-door/loom-renderer";
import {
  ArrowLeft,
  Bot,
  ChevronDown,
  ClockFading,
  Eye,
  GraduationCap,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import type { LobbyMatchResult, MatchPlayer } from "@/hooks/useLobbyMatchStart";
import { LobbyDropdown } from "../LobbyDropdown";
import type { BrowserType } from "./IframePreview";
import { BrowserTypeSelector, DeviceSelector } from "./PreviewSelectors";

interface PreviewControlsToolbarProps {
  // Device/browser controls
  selectedDevice: DevicePreset;
  onDeviceChange: (device: DevicePreset) => void;
  browserType: BrowserType;
  onBrowserTypeChange: (type: BrowserType) => void;

  // Player controls
  players?: MatchPlayer[];
  viewingPlayer?: number;
  onPlayerSwitch?: (slot: number) => void;
  playerCount?: number;
  onPlayerCountChange?: (count: number) => void;
  minPlayers?: number;
  maxPlayers?: number;

  // Lobby controls
  gameId?: number | null;
  onLobbyMatchStart?: (result: LobbyMatchResult, lobbyId?: number) => void;

  // Restart control
  onRestart?: () => void;
  onResetPlayData?: () => void;
  isLoading?: boolean;
  showRestart?: boolean;

  // Player selector control
  showPlayerSelector?: boolean;

  // Tutorial mode control
  tutorialMode?: boolean;
  onTutorialModeChange?: (enabled: boolean) => void;

  // Element inspect mode control
  inspectMode?: boolean;
  onInspectModeChange?: (enabled: boolean) => void;

  // Bot play controls
  enabledBotPlayerIds?: number[];
  onBotToggle?: (playerId: number, enabled: boolean) => void;

  // Visual variant: "header" spans full width with border, "floating" is compact and rounded
  variant?: "header" | "floating";

  // Version history
  versionHistoryOpen?: boolean;
  onToggleVersionHistory?: () => void;

  // Admin sandbox refresh
  onRefreshSandbox?: () => void;
  isRefreshingSandbox?: boolean;

  onBack?: () => void;
}

interface UnifiedPlayerDropdownProps {
  players: MatchPlayer[];
  viewingPlayer: number;
  onPlayerSwitch?: (slot: number) => void;
  playerCount: number;
  onPlayerCountChange?: (count: number) => void;
  minPlayers: number;
  maxPlayers: number;
  enabledBotPlayerIds: number[];
  onBotToggle?: (playerId: number, enabled: boolean) => void;
}

function UnifiedPlayerDropdown({
  players,
  viewingPlayer,
  onPlayerSwitch,
  playerCount,
  onPlayerCountChange,
  minPlayers,
  maxPlayers,
  enabledBotPlayerIds,
  onBotToggle,
}: UnifiedPlayerDropdownProps) {
  const hasMatch = players.length > 0;
  const hasMultiplePlayerOptions = maxPlayers > minPlayers;
  const effectivePlayerCount = hasMatch ? players.length : playerCount;

  const playerSlots = hasMatch
    ? players
    : Array.from({ length: effectivePlayerCount }, (_, i) => ({
        slot: i + 1,
        username: `Player ${i + 1}`,
      }));

  const anyBotEnabled = playerSlots.some((p) => enabledBotPlayerIds.includes(p.slot));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          title="Players"
          className={`text-xs ${
            anyBotEnabled
              ? "border-0 bg-emerald-600 text-white hover:bg-emerald-500"
              : "bg-muted hover:bg-accent"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{effectivePlayerCount}P</span>
          <ChevronDown className="w-3 h-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="bg-card border-border w-max max-w-[min(100vw-2rem,240px)]"
      >
        {hasMultiplePlayerOptions && (
          <>
            <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
              Player Count
            </DropdownMenuLabel>
            <div className="flex gap-1 px-2 pb-2">
              {Array.from({ length: maxPlayers - minPlayers + 1 }, (_, i) => minPlayers + i).map(
                (n) => (
                  <Button
                    key={n}
                    type="button"
                    variant={effectivePlayerCount === n ? "default" : "secondary"}
                    size="sm"
                    onClick={() => onPlayerCountChange?.(n)}
                    className={`min-w-7 px-2 text-xs ${
                      effectivePlayerCount === n ? "" : "bg-muted hover:bg-accent"
                    }`}
                  >
                    {n}
                  </Button>
                ),
              )}
            </div>
            <DropdownMenuSeparator />
          </>
        )}
        {playerSlots.map((player) => {
          const isViewing = viewingPlayer === player.slot;
          const isBotEnabled = enabledBotPlayerIds.includes(player.slot);
          return (
            <PlayerRow
              key={player.slot}
              slot={player.slot}
              isViewing={isViewing}
              isBotEnabled={isBotEnabled}
              onViewSwitch={() => onPlayerSwitch?.(player.slot)}
              onBotToggle={onBotToggle ? () => onBotToggle(player.slot, !isBotEnabled) : undefined}
            />
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface PlayerRowProps {
  slot: number;
  isViewing: boolean;
  isBotEnabled: boolean;
  onViewSwitch: () => void;
  onBotToggle?: () => void;
}

function PlayerRow({ slot, isViewing, isBotEnabled, onViewSwitch, onBotToggle }: PlayerRowProps) {
  return (
    <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onViewSwitch}
        className={`shrink-0 px-1.5 ${
          isViewing
            ? "text-blue-500 hover:text-blue-500"
            : "text-muted-foreground hover:text-foreground"
        }`}
        title={isViewing ? "Currently viewing" : `Switch view to Player ${slot}`}
      >
        <Eye className={`w-3.5 h-3.5 ${isViewing ? "opacity-100" : "opacity-40"}`} />
        <span className="font-medium text-foreground">Player {slot}</span>
      </Button>
      {onBotToggle && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onBotToggle}
          title={isBotEnabled ? `Disable bot for Player ${slot}` : `Enable bot for Player ${slot}`}
          className={
            isBotEnabled
              ? "size-7 text-emerald-500 hover:bg-transparent hover:text-emerald-400"
              : "size-7 text-muted-foreground/40 hover:text-muted-foreground"
          }
        >
          <Bot className="w-3.5 h-3.5" />
        </Button>
      )}
    </div>
  );
}

export function PreviewControlsToolbar({
  selectedDevice,
  onDeviceChange,
  browserType,
  onBrowserTypeChange,
  players = [],
  viewingPlayer = 1,
  onPlayerSwitch,
  playerCount,
  onPlayerCountChange,
  minPlayers = 1,
  maxPlayers = 1,
  onRestart,
  onResetPlayData,
  isLoading = false,
  showRestart = true,
  showPlayerSelector = true,
  tutorialMode = false,
  onTutorialModeChange,
  inspectMode = false,
  onInspectModeChange,
  enabledBotPlayerIds = [],
  onBotToggle,
  variant = "header",
  gameId,
  onLobbyMatchStart,
  versionHistoryOpen = false,
  onToggleVersionHistory,
  onRefreshSandbox,
  isRefreshingSandbox = false,
  onBack,
}: PreviewControlsToolbarProps) {
  const isMobile = useIsMobile();
  const [showResetConfirm, setShowResetConfirm] = React.useState(false);

  const showLobbyDropdown = gameId && maxPlayers > 1 && onLobbyMatchStart;

  const containerClassName =
    variant === "floating"
      ? "inline-flex items-center justify-center gap-3 px-3 py-2 bg-card/90 backdrop-blur-sm rounded-lg shadow-lg relative z-10"
      : `flex flex-wrap items-center justify-center gap-2 px-4 py-2 bg-card border-border relative z-10 overflow-hidden ${isMobile ? "border-t" : "border-b"}`;

  return (
    <div className={containerClassName}>
      {onBack && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={onBack}
          title="Back"
          className="shrink-0 bg-muted text-foreground hover:bg-muted-foreground/20"
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
      )}
      {onToggleVersionHistory && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={onToggleVersionHistory}
          title={versionHistoryOpen ? "Close version history" : "Version history"}
          className={
            versionHistoryOpen
              ? "border-0 bg-blue-600 text-white hover:bg-blue-500"
              : "bg-muted text-foreground hover:bg-muted-foreground/20"
          }
        >
          <ClockFading className="w-4 h-4" />
        </Button>
      )}
      {showRestart && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              disabled={isLoading || !onRestart}
              title="Reset options"
              className="bg-muted text-foreground hover:bg-muted-foreground/20"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="bg-card border-border">
            <DropdownMenuItem onClick={onRestart} className="cursor-pointer hover:bg-accent">
              <RotateCcw className="w-3 h-3 mr-2 text-muted-foreground" />
              <span className="text-foreground">Reset Match</span>
            </DropdownMenuItem>
            {onResetPlayData && (
              <DropdownMenuItem
                onClick={() => setShowResetConfirm(true)}
                className="cursor-pointer hover:bg-accent text-red-400 hover:text-red-300"
              >
                <Trash2 className="w-3 h-3 mr-2" />
                <span>Reset Play Data</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {showPlayerSelector && (
        <UnifiedPlayerDropdown
          players={players}
          viewingPlayer={viewingPlayer}
          onPlayerSwitch={onPlayerSwitch}
          playerCount={playerCount ?? minPlayers}
          onPlayerCountChange={onPlayerCountChange}
          minPlayers={minPlayers}
          maxPlayers={maxPlayers}
          enabledBotPlayerIds={enabledBotPlayerIds}
          onBotToggle={onBotToggle}
        />
      )}
      {!isMobile && (
        <>
          <DeviceSelector selectedDevice={selectedDevice} onDeviceChange={onDeviceChange} />
          <BrowserTypeSelector
            browserType={browserType}
            onBrowserTypeChange={onBrowserTypeChange}
          />
        </>
      )}
      {onTutorialModeChange && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => onTutorialModeChange(!tutorialMode)}
          title={tutorialMode ? "Tutorial mode on" : "Tutorial mode off"}
          className={
            tutorialMode
              ? "border-0 bg-violet-600 text-white hover:bg-violet-500"
              : "bg-muted text-foreground hover:bg-muted-foreground/20"
          }
        >
          <GraduationCap className="w-4 h-4" />
        </Button>
      )}
      {onInspectModeChange && !isMobile && (
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => onInspectModeChange(!inspectMode)}
          title={inspectMode ? "Inspect mode on — click an element" : "Inspect element"}
          className={
            inspectMode
              ? "border-0 bg-sky-600 text-white hover:bg-sky-500"
              : "bg-muted text-foreground hover:bg-muted-foreground/20"
          }
        >
          <MousePointerClick className="w-4 h-4" />
        </Button>
      )}
      {showLobbyDropdown && onLobbyMatchStart && (
        <LobbyDropdown
          gameId={gameId}
          minPlayers={minPlayers}
          maxPlayers={maxPlayers}
          onMatchStart={onLobbyMatchStart}
        />
      )}
      {onRefreshSandbox && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRefreshSandbox}
          disabled={isRefreshingSandbox}
          title="Create a fresh sandbox with the latest SDK"
          className="bg-muted text-foreground hover:bg-muted-foreground/20 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingSandbox ? "animate-spin" : ""}`} />
          {isRefreshingSandbox ? "Creating…" : "Sandbox"}
        </Button>
      )}
      <AlertDialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset Play Data</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete all gameplay state and player data, restoring seeded content to its
              original values. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => onResetPlayData?.()}
              className="bg-red-600 hover:bg-red-700"
            >
              Reset Play Data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
