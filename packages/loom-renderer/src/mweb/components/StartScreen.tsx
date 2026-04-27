import "../animations.css";
import { HowToPlayPanel } from "./HowToPlayPanel";

interface StartScreenProps {
  /** Game title displayed prominently */
  title?: string;
  /** Brief description or goal (e.g., "Group words that share a common thread.") */
  description?: string;
  /** 1-3 short bullets describing core gameplay */
  quickRules?: string[];
  /** One-sentence win condition */
  winCondition?: string;
  /** Formatted date for daily games (e.g., "January 10, 2026") */
  dailyDate?: string;
  /** Callback when user taps Play */
  onStart: () => void;
  /** Whether to show the "Invite Friends" button (multiplayer games) */
  showLobbyButton?: boolean;
  /** Callback when user taps "Invite Friends" */
  onLobbyOpen?: () => void;
  /** Callback when user taps "Leaderboard" */
  onLeaderboardOpen?: () => void;
  /** Callback when user taps "Challenge Friends" (copies invite link) */
  onChallengeFriends?: () => void;
  /** CSS class for title animation (defaults to animate-wiggle) */
  titleAnimationClass?: string;
  /** CSS class for play button animation (defaults to animate-bounce) */
  buttonAnimationClass?: string;
}

/**
 * Pre-game start screen component.
 * Shows game title, date (for daily games), description, and Play button.
 */
export function StartScreen({
  title,
  description,
  quickRules = [],
  winCondition,
  dailyDate,
  onStart,
  showLobbyButton,
  onLobbyOpen,
  onLeaderboardOpen,
  onChallengeFriends,
  titleAnimationClass,
  buttonAnimationClass,
}: StartScreenProps) {
  const resolvedTitleAnimationClass = titleAnimationClass ?? "animate-wiggle";
  const resolvedButtonAnimationClass = buttonAnimationClass ?? "animate-bounce";

  return (
    <div
      className="loom-mweb-root relative h-full flex flex-col items-center justify-center px-6 py-12 overflow-hidden"
      style={{ backgroundColor: "var(--game-header)" }}
    >
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm">
        {/* Game title */}
        {title && (
          <h1 className={`text-3xl font-heading text-white mb-2 ${resolvedTitleAnimationClass}`}>
            {title}
          </h1>
        )}

        {/* Date (daily games) */}
        {dailyDate && <p className="text-lg font-medium text-white/90 mb-4">{dailyDate}</p>}

        {/* Description */}
        {description && <p className="text-white/80 text-lg mt-2 leading-relaxed">{description}</p>}

        <HowToPlayPanel
          quickRules={quickRules}
          winCondition={winCondition}
          className="mt-5 w-full rounded-2xl bg-black/15 px-4 py-3 text-left"
          headingClassName="mb-2 text-xs font-semibold uppercase tracking-wide text-white/90"
          listClassName="space-y-1.5"
          itemClassName="text-sm text-white/90 leading-snug"
          bulletClassName="mt-1.5 h-1.5 w-1.5 rounded-full bg-white/80 shrink-0"
          winClassName="mt-3 text-sm text-white"
        />

        {/* Play button */}
        <button
          type="button"
          onClick={onStart}
          className={`mt-8 px-12 py-3 rounded-full font-heading text-lg transition-opacity hover:opacity-90 ${resolvedButtonAnimationClass}`}
          style={{
            backgroundColor: "var(--game-text-on-primary)",
            color: "var(--game-header)",
          }}
        >
          Play
        </button>

        {showLobbyButton && onLobbyOpen && (
          <button
            type="button"
            onClick={onLobbyOpen}
            className="mt-3 px-12 py-3 rounded-full font-heading text-lg transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "color-mix(in oklch, var(--game-text-on-primary) 20%, transparent)",
              color: "var(--game-text-on-primary)",
            }}
          >
            Invite Friends
          </button>
        )}

        {onChallengeFriends && (
          <button
            type="button"
            onClick={onChallengeFriends}
            className="mt-3 px-12 py-3 rounded-full font-heading text-lg transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "color-mix(in oklch, var(--game-text-on-primary) 20%, transparent)",
              color: "var(--game-text-on-primary)",
            }}
          >
            Challenge Friends
          </button>
        )}

        {onLeaderboardOpen && (
          <button
            type="button"
            onClick={onLeaderboardOpen}
            className="mt-3 px-12 py-3 rounded-full font-heading text-lg transition-opacity hover:opacity-90"
            style={{
              backgroundColor: "color-mix(in oklch, var(--game-text-on-primary) 20%, transparent)",
              color: "var(--game-text-on-primary)",
            }}
          >
            Leaderboard
          </button>
        )}
      </div>
    </div>
  );
}
