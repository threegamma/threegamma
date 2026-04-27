import { BarChart3, BookOpen, Flag, Trophy, X } from "lucide-react";
import { BottomDrawer } from "./BottomDrawer";

interface GameMenuDrawerProps {
  /** Whether the drawer is open */
  isOpen: boolean;
  /** Callback to close the drawer */
  onClose: () => void;
  /** Callback when "How to Play" is tapped */
  onRulesClick?: () => void;
  /** Callback when "Resign" is tapped */
  onResignClick?: () => void;
  /** Whether to show the resign option (hide when game is complete) */
  showResign?: boolean;
  /** Game title to show in drawer header (defaults to "Menu") */
  gameTitle?: string;
  /** Whether the game has ended (and victory screen was dismissed) */
  isGameComplete?: boolean;
  /** Callback to show victory/results screen */
  onViewResults?: () => void;
  /** Callback when user taps "Leaderboard" */
  onLeaderboardOpen?: () => void;
  /** Callback when user taps "Report Game" */
  onReportClick?: () => void;
}

interface MenuItemProps {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  labelClassName?: string;
}

function MenuItem({ onClick, icon, label, labelClassName = "text-slate-900" }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-4 px-4 py-3 hover:bg-slate-50 transition-colors"
    >
      {icon}
      <span className={`text-base font-medium ${labelClassName}`}>{label}</span>
    </button>
  );
}

function PrimaryIconBg({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center"
      style={{ backgroundColor: "color-mix(in srgb, var(--game-primary) 12%, transparent)" }}
    >
      {children}
    </div>
  );
}

/**
 * Bottom drawer menu for game actions.
 * Provides access to rules and resign options.
 */
export function GameMenuDrawer({
  isOpen,
  onClose,
  onRulesClick,
  onResignClick,
  showResign = true,
  gameTitle,
  isGameComplete,
  onViewResults,
  onLeaderboardOpen,
  onReportClick,
}: GameMenuDrawerProps) {
  return (
    <BottomDrawer isOpen={isOpen} onClose={onClose}>
      <div className="shrink-0 flex items-center justify-between px-4 pt-4 pb-2 border-b border-slate-100">
        <span className="text-base font-semibold text-slate-900">{gameTitle || "Menu"}</span>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4 text-slate-600" />
        </button>
      </div>

      <div className="py-2">
        {onRulesClick && (
          <MenuItem
            onClick={() => {
              onRulesClick();
              onClose();
            }}
            icon={
              <PrimaryIconBg>
                <BookOpen className="w-5 h-5" style={{ color: "var(--game-primary)" }} />
              </PrimaryIconBg>
            }
            label="How to Play"
          />
        )}

        {isGameComplete && onViewResults && (
          <MenuItem
            onClick={() => {
              onViewResults();
              onClose();
            }}
            icon={
              <PrimaryIconBg>
                <Trophy className="w-5 h-5" style={{ color: "var(--game-primary)" }} />
              </PrimaryIconBg>
            }
            label="View Results"
          />
        )}

        {showResign && onResignClick && (
          <MenuItem
            onClick={() => {
              onResignClick();
              onClose();
            }}
            icon={
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <Flag className="w-5 h-5 text-red-600" />
              </div>
            }
            label="Resign"
          />
        )}

        {onLeaderboardOpen && (
          <MenuItem
            onClick={() => {
              onLeaderboardOpen();
              onClose();
            }}
            icon={
              <PrimaryIconBg>
                <BarChart3 className="w-5 h-5" style={{ color: "var(--game-primary)" }} />
              </PrimaryIconBg>
            }
            label="Leaderboard"
          />
        )}

        {onReportClick && (
          <MenuItem
            onClick={() => {
              onReportClick();
              onClose();
            }}
            icon={
              <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center">
                <Flag className="w-5 h-5 text-orange-500" />
              </div>
            }
            label="Report Game"
            labelClassName="text-slate-500"
          />
        )}
      </div>
    </BottomDrawer>
  );
}
