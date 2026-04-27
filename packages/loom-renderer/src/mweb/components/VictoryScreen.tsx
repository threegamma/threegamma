import { X } from "lucide-react";

interface PlayerResultData {
  playerId: number;
  outcome: "win" | "loss" | "draw" | "complete" | "eliminated" | "quit";
  score?: number;
  placement?: number;
  username?: string;
}

export interface DailyStats {
  totalPlayed: number;
  currentStreak: number;
  longestStreak: number;
}

interface VictoryScreenProps {
  /** Results for all players in the match */
  results: PlayerResultData[];
  /** The player viewing this screen */
  playerId: number;
  /** Player usernames by ID */
  playerNames?: Record<number, string>;
  /** Callback to restart the match */
  onRestart?: () => void;
  /** Callback to go back to game list */
  onExit?: () => void;
  /** Callback to dismiss the victory screen and view the game */
  onDismiss?: () => void;
  /** When true, hides the "Play Again" button (e.g. daily puzzles show previous days inline) */
  hidePlayAgain?: boolean;
  /** Additional content to render (e.g., leaderboard) */
  children?: React.ReactNode;
  /** Content rendered below the action buttons */
  footer?: React.ReactNode;
  /** Daily game stats (only shown if provided, also hides Play Again button) */
  dailyStats?: DailyStats;
}

interface OutcomeDisplay {
  emoji: string;
  label: string;
}

function getOutcomeDisplay(
  outcome: PlayerResultData["outcome"],
  isSoloGame = false,
): OutcomeDisplay {
  switch (outcome) {
    case "win":
      return { emoji: "🏆", label: "Victory!" };
    case "loss":
      // Solo games show "Game Over" instead of "Defeat" (no opponent to lose to)
      if (isSoloGame) {
        return { emoji: "🎮", label: "Game Over" };
      }
      return { emoji: "😔", label: "Defeat" };
    case "draw":
      return { emoji: "🤝", label: "Draw" };
    case "complete":
      if (isSoloGame) {
        return { emoji: "🎯", label: "Finished!" };
      }
      return { emoji: "🎮", label: "Game Over" };
    case "eliminated":
      return { emoji: "💀", label: "Eliminated" };
    case "quit":
      return { emoji: "🚪", label: "Resigned" };
    default:
      return { emoji: "🎮", label: "Game Over" };
  }
}

interface OutcomeHeaderProps {
  outcome: PlayerResultData["outcome"];
  score?: number;
  isSoloGame?: boolean;
}

function OutcomeHeader({ outcome, score, isSoloGame = false }: OutcomeHeaderProps) {
  const display = getOutcomeDisplay(outcome, isSoloGame);

  return (
    <div className="text-center mb-8">
      <h1 className="text-3xl font-bold text-white">
        {display.emoji} {display.label}
      </h1>
      {score !== undefined && (
        <div className="text-2xl text-white mt-2">
          Score: <span className="font-bold">{score}</span>
        </div>
      )}
    </div>
  );
}

interface DailyStatsPanelProps {
  stats: DailyStats;
}

function DailyStatsPanel({ stats }: DailyStatsPanelProps) {
  return (
    <div className="w-full max-w-sm mb-8">
      <h2 className="text-sm text-slate-400 uppercase tracking-wide mb-3 text-center">
        Statistics
      </h2>
      <div className="flex justify-center gap-6">
        <StatItem value={stats.totalPlayed} label="Played" />
        <StatItem value={stats.currentStreak} label="Current Streak" />
        <StatItem value={stats.longestStreak} label="Max Streak" />
      </div>
    </div>
  );
}

interface StatItemProps {
  value: number;
  label: string;
}

function StatItem({ value, label }: StatItemProps) {
  return (
    <div className="text-center">
      <div className="text-2xl font-bold text-white">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

interface ResultsTableProps {
  results: PlayerResultData[];
  playerId: number;
  playerNames: Record<number, string>;
}

function ResultsTable({ results, playerId, playerNames }: ResultsTableProps) {
  const sortedResults = [...results].sort((a, b) => {
    if (a.score !== undefined && b.score !== undefined) {
      return b.score - a.score;
    }
    const outcomePriority: Record<string, number> = {
      win: 0,
      draw: 1,
      complete: 2,
      loss: 3,
      eliminated: 4,
      quit: 5,
    };
    return (outcomePriority[a.outcome] ?? 6) - (outcomePriority[b.outcome] ?? 6);
  });

  return (
    <div className="w-full max-w-sm mb-8">
      <h2 className="text-sm text-slate-400 uppercase tracking-wide mb-2 text-center">Results</h2>
      <div className="bg-slate-800 rounded-lg overflow-hidden">
        {sortedResults.map((result, index) => (
          <PlayerResultRow
            key={result.playerId}
            result={result}
            playerId={playerId}
            playerNames={playerNames}
            isFirst={index === 0}
          />
        ))}
      </div>
    </div>
  );
}

interface PlayerResultRowProps {
  result: PlayerResultData;
  playerId: number;
  playerNames: Record<number, string>;
  isFirst: boolean;
}

function PlayerResultRow({ result, playerId, playerNames, isFirst }: PlayerResultRowProps) {
  const isViewer = result.playerId === playerId;
  const name = playerNames[result.playerId] ?? result.username ?? `Player ${result.playerId}`;
  const display = getOutcomeDisplay(result.outcome);

  return (
    <div
      className={`flex items-center justify-between px-4 py-3 ${
        isViewer ? "bg-slate-700" : ""
      } ${!isFirst ? "border-t border-slate-700" : ""}`}
    >
      <div className="flex items-center gap-3">
        <span className="text-lg">{display.emoji}</span>
        <span className={isViewer ? "text-white font-medium" : "text-slate-300"}>
          {name}
          {isViewer && " (You)"}
        </span>
      </div>
      <div className="text-right">
        {result.score !== undefined && (
          <span className="text-white font-medium">{result.score}</span>
        )}
      </div>
    </div>
  );
}

interface ActionButtonsProps {
  onRestart?: () => void;
  onExit?: () => void;
  hidePlayAgain: boolean;
}

function ActionButtons({ onRestart, onExit, hidePlayAgain }: ActionButtonsProps) {
  return (
    <div className="flex gap-3">
      {onRestart && !hidePlayAgain && (
        <button
          type="button"
          onClick={onRestart}
          className="flex-1 px-6 py-3 rounded-xl font-heading text-lg text-white transition-opacity hover:opacity-90 shadow-lg"
          style={{ backgroundColor: "color-mix(in srgb, var(--game-button) 75%, white)" }}
        >
          Play Again
        </button>
      )}
      {onExit && (
        <button
          type="button"
          onClick={onExit}
          className="flex-1 px-6 py-3 rounded-xl font-heading text-lg text-white transition-opacity hover:opacity-90 shadow-lg"
          style={{ backgroundColor: "color-mix(in srgb, var(--game-button) 75%, white)" }}
        >
          Exit
        </button>
      )}
    </div>
  );
}

/**
 * Victory/Game Over screen component.
 * Shows final results, scores, and action buttons.
 * Uses fixed positioning to cover the entire viewport including header.
 */
export function VictoryScreen({
  results,
  playerId,
  playerNames = {},
  onRestart,
  onExit,
  onDismiss,
  hidePlayAgain = false,
  children,
  footer,
  dailyStats,
}: VictoryScreenProps) {
  const viewerResult = results.find((r) => r.playerId === playerId);
  const viewerOutcome = viewerResult?.outcome ?? "complete";
  const isSoloGame = results.length === 1;

  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center z-50 px-4 py-12 overflow-y-auto pt-safe pb-safe"
      style={{ backgroundColor: "var(--game-header)" }}
    >
      {/* Close button - allows dismissing to view the final game state */}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors mt-safe"
          aria-label="Close"
        >
          <X className="w-4 h-4 text-white" />
        </button>
      )}

      <div className="flex flex-col items-center w-full max-w-2xl">
        <OutcomeHeader
          outcome={viewerOutcome}
          score={viewerResult?.score}
          isSoloGame={isSoloGame}
        />

        {dailyStats && <DailyStatsPanel stats={dailyStats} />}

        {results.length > 1 && (
          <ResultsTable results={results} playerId={playerId} playerNames={playerNames} />
        )}

        {children && <div className="w-full mb-8">{children}</div>}

        <ActionButtons
          onRestart={onRestart}
          onExit={onExit}
          hidePlayAgain={hidePlayAgain || !!dailyStats}
        />

        {footer && <div className="w-full mt-8">{footer}</div>}
      </div>
    </div>
  );
}
