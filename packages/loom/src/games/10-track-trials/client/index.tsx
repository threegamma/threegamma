import {
  Button,
  GameShell,
  Icon,
  Image,
  LoadingOverlay,
  useAction,
  useAsset,
  useGameState,
  usePlatform,
  useTutorialHints,
} from "@fifth-door/loom-client";
import trophyIcon from "@iconify-icons/game-icons/trophy";
import arrowDownIcon from "@iconify-icons/mdi/arrow-down-bold";
import arrowLeftIcon from "@iconify-icons/mdi/arrow-left-bold";
import arrowUpIcon from "@iconify-icons/mdi/arrow-up-bold";
import headCogIcon from "@iconify-icons/mdi/head-cog";
import lockIcon from "@iconify-icons/mdi/lock";
import editIcon from "@iconify-icons/mdi/pencil";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type {
  RoundTheme,
  ScoreBreakdown,
  SongwriterIdolAction,
  SongwriterIdolClientState,
  Track,
} from "../state";
import { useSongwriterIdolStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-tracklist",
    hint: "Tap any unlocked round to start writing a track. Join mid-season? Catch up by writing missed rounds!",
  },
  {
    id: "tutorial-title",
    hint: "Give your song a title before writing your lyrics.",
  },
  {
    id: "tutorial-lyrics",
    hint: "Write your Verse 1 to set the scene, your Pre-Chorus to build tension, and your Chorus to deliver the hook.",
  },
];

/** Count lines in a text string */
function countLines(text: string): number {
  if (!text.trim()) return 0;
  return text.trim().split("\n").length;
}

/** Header showing season info */
function HeaderContent() {
  const state = useSongwriterIdolStore((s) => s.state);

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-game-contrast">10-Track Trials</span>
      <span className="text-xs text-game-contrast/70">Day {state.seasonDay} of 10</span>
    </div>
  );
}

interface LyricSectionProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

/** Single text area for a lyric section */
function LyricSection({ label, value, onChange, disabled }: LyricSectionProps) {
  const lines = countLines(value);
  const lineWarning = lines > 0 && (lines < 2 || lines > 6);
  const fieldId = `lyrics-${label.toLowerCase().replace(/\s+/g, "-")}`;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <label htmlFor={fieldId} className="text-sm font-semibold text-game-text">
          {label}
        </label>
        <span className={`text-xs ${lineWarning ? "text-game-warning" : "text-game-text-muted"}`}>
          {lines} {lines === 1 ? "line" : "lines"}
        </span>
      </div>
      <textarea
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={4}
        className="w-full px-3 py-2 rounded-lg bg-game-secondary border border-game-border text-game-text placeholder:text-game-text-muted resize-none focus:outline-none focus:ring-2 focus:ring-game-interactive"
        placeholder={`Write your ${label.toLowerCase()}...`}
      />
    </div>
  );
}

/** The main lyric writing editor */
function LyricEditor() {
  const action = useAction<SongwriterIdolAction>();
  const state = useSongwriterIdolStore((s) => s.state);
  const title = useSongwriterIdolStore((s) => s.title);
  const verse1 = useSongwriterIdolStore((s) => s.verse1);
  const preChorus = useSongwriterIdolStore((s) => s.preChorus);
  const chorus = useSongwriterIdolStore((s) => s.chorus);
  const setTitle = useSongwriterIdolStore((s) => s.setTitle);
  const setVerse1 = useSongwriterIdolStore((s) => s.setVerse1);
  const setPreChorus = useSongwriterIdolStore((s) => s.setPreChorus);
  const setChorus = useSongwriterIdolStore((s) => s.setChorus);
  const setSubmitting = useSongwriterIdolStore((s) => s.setSubmitting);
  const clearForm = useSongwriterIdolStore((s) => s.clearForm);
  const isSubmitting = useSongwriterIdolStore((s) => s.isSubmitting);
  const isComplete = useSongwriterIdolStore((s) => s.isComplete);

  const canSubmit =
    title.trim().length > 0 &&
    verse1.trim().length > 0 &&
    preChorus.trim().length > 0 &&
    chorus.trim().length > 0 &&
    !isSubmitting &&
    !isComplete;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    await action("submit_song", { title, verse1, preChorus, chorus });
    clearForm();
  };

  const handleBack = async () => {
    await action("back_to_tracklist");
  };

  return (
    <div className="flex flex-col h-full">
      {/* Back button and round info */}
      <div className="flex items-center gap-3 px-3 py-2 border-b border-game-border">
        <button
          type="button"
          onClick={handleBack}
          className="p-1.5 -ml-1.5 text-game-text-muted hover:text-game-text"
        >
          <Icon name={arrowLeftIcon} className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <span className="text-sm font-medium text-game-text-muted">
            Round {state.activeWritingRound}
          </span>
        </div>
        <span className="text-sm font-bold text-game-text">
          {Math.round(state.cumulativeScore * 10) / 10} pts
        </span>
      </div>

      {/* Editor content */}
      <div id="tutorial-lyrics" className="flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-3">
        {/* Theme and prompt */}
        <div className="text-center py-2">
          <h2 className="text-xl font-bold text-game-text">{state.currentTheme}</h2>
          <p className="text-sm text-game-text-muted italic mt-1">{state.currentPrompt}</p>
        </div>

        {/* Song title input */}
        <div id="tutorial-title" className="flex flex-col gap-1">
          <label htmlFor="song-title-input" className="text-sm font-semibold text-game-text">
            Song Title
          </label>
          <input
            id="song-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isSubmitting || isComplete}
            maxLength={60}
            className="w-full px-3 py-2 rounded-lg bg-game-secondary border border-game-border text-game-text text-center font-medium placeholder:text-game-text-muted focus:outline-none focus:ring-2 focus:ring-game-interactive"
            placeholder="Name your track..."
          />
        </div>

        <LyricSection
          label="Verse 1"
          value={verse1}
          onChange={setVerse1}
          disabled={isSubmitting || isComplete}
        />
        <LyricSection
          label="Pre-Chorus"
          value={preChorus}
          onChange={setPreChorus}
          disabled={isSubmitting || isComplete}
        />
        <LyricSection
          label="Chorus"
          value={chorus}
          onChange={setChorus}
          disabled={isSubmitting || isComplete}
        />
      </div>

      {/* Submit button */}
      <div id="tutorial-submit" className="px-3 py-3 border-t border-game-border">
        <Button onClick={handleSubmit} disabled={!canSubmit} className="w-full">
          {isSubmitting ? "Submitting..." : "Submit Song"}
        </Button>
      </div>
    </div>
  );
}

interface ScoreCardProps {
  score: ScoreBreakdown;
}

/** Score card showing the breakdown for a track */
function ScoreCard({ score }: ScoreCardProps) {
  const categories = [
    { label: "Clarity", value: score.clarity },
    { label: "Creativity", value: score.creativity },
    { label: "Emotion", value: score.emotionVibe },
    { label: "Structure", value: score.structure },
  ];

  return (
    <div className="bg-game-background rounded-lg p-3">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-game-text">Score</span>
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="text-xl font-bold text-game-text"
        >
          {score.total}/10
        </motion.span>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-3">
        {categories.map(({ label, value }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="flex items-center justify-between"
          >
            <span className="text-xs text-game-text-muted">{label}</span>
            <div className="flex items-center gap-1">
              <div className="w-12 h-1.5 bg-game-border rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(value / 2.5) * 100}%` }}
                  transition={{ delay: i * 0.1 + 0.2 }}
                  className={`h-full rounded-full ${
                    value >= 2
                      ? "bg-game-success"
                      : value >= 1.5
                        ? "bg-game-warning"
                        : "bg-game-error"
                  }`}
                />
              </div>
              <span className="text-xs font-medium text-game-text w-6 text-right">{value}</span>
            </div>
          </motion.div>
        ))}
      </div>

      <p className="text-sm text-game-text-muted italic leading-relaxed">"{score.commentary}"</p>
    </div>
  );
}

interface RoundCardProps {
  round: number;
  theme: RoundTheme | undefined;
  track: Track | undefined;
  isUnlocked: boolean;
  isExpanded: boolean;
  onSelect: () => void;
  onToggle: () => void;
}

/** Round card for the tracklist */
function RoundCard({
  round,
  theme,
  track,
  isUnlocked,
  isExpanded,
  onSelect,
  onToggle,
}: RoundCardProps) {
  const isCompleted = !!track;

  // Locked round
  if (!isUnlocked) {
    return (
      <div className="bg-game-secondary/30 rounded-lg p-3 flex items-center gap-3 opacity-50">
        <span className="text-sm font-medium text-game-text-muted w-6">{round}.</span>
        <Icon name={lockIcon} className="w-4 h-4 text-game-text-muted" />
        <span className="text-game-text-muted flex-1">Unlocks later</span>
      </div>
    );
  }

  // Completed round
  if (isCompleted) {
    const scoreColor =
      (track.score?.total ?? 0) >= 8
        ? "text-game-success"
        : (track.score?.total ?? 0) >= 6
          ? "text-game-warning"
          : "text-game-text-muted";

    return (
      <motion.div layout className="bg-game-secondary rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={onToggle}
          className="w-full p-3 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="text-sm font-medium text-game-text-muted w-6 shrink-0">{round}.</span>
            <div className="min-w-0">
              <span className="font-semibold text-game-text block truncate">{track.title}</span>
              <span className="text-xs text-game-text-muted">{track.theme}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-bold ${scoreColor}`}>{track.score?.total ?? "—"}/10</span>
            <Icon
              name={isExpanded ? arrowUpIcon : arrowDownIcon}
              className="w-4 h-4 text-game-text-muted"
            />
          </div>
        </button>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-game-border"
            >
              <div className="p-3 space-y-3">
                {/* Lyrics */}
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium text-game-text">Verse 1:</span>
                    <p className="text-game-text-muted whitespace-pre-line">{track.verse1}</p>
                  </div>
                  <div>
                    <span className="font-medium text-game-text">Pre-Chorus:</span>
                    <p className="text-game-text-muted whitespace-pre-line">{track.preChorus}</p>
                  </div>
                  <div>
                    <span className="font-medium text-game-text">Chorus:</span>
                    <p className="text-game-text-muted whitespace-pre-line">{track.chorus}</p>
                  </div>
                </div>

                {/* Score breakdown */}
                {track.score && <ScoreCard score={track.score} />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  }

  // Available to write
  return (
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onSelect}
      className="w-full bg-game-interactive/10 border-2 border-game-interactive/30 rounded-lg p-3 flex items-center gap-3 text-left hover:bg-game-interactive/20 transition-colors"
    >
      <span className="text-sm font-medium text-game-interactive w-6">{round}.</span>
      <div className="flex-1">
        <span className="font-semibold text-game-text">{theme?.theme ?? "—"}</span>
        <p className="text-xs text-game-text-muted mt-0.5 line-clamp-1">{theme?.prompt}</p>
      </div>
      <Icon name={editIcon} className="w-4 h-4 text-game-interactive" />
    </motion.button>
  );
}

/** Track leaderboard view */
function TrackLeaderboardView() {
  const state = useSongwriterIdolStore((s) => s.state);
  const selectedRound = useSongwriterIdolStore((s) => s.selectedLeaderboardRound);
  const setSelectedRound = useSongwriterIdolStore((s) => s.setSelectedLeaderboardRound);
  const viewerId = useSongwriterIdolStore((s) => s.viewerId);

  const leaderboard = state.trackLeaderboards[selectedRound] ?? { entries: [] };
  const theme = state.roundThemes.find((t) => t.round === selectedRound);

  return (
    <div className="flex flex-col gap-3">
      {/* Round selector */}
      <div className="flex flex-wrap gap-1 justify-center">
        {Array.from({ length: state.totalRounds }, (_, i) => i + 1).map((round) => (
          <button
            key={round}
            type="button"
            onClick={() => setSelectedRound(round)}
            className={`w-8 h-8 rounded-full text-sm font-medium transition-colors ${
              selectedRound === round
                ? "bg-game-interactive text-game-contrast"
                : "bg-game-secondary text-game-text-muted hover:bg-game-secondary/80"
            }`}
          >
            {round}
          </button>
        ))}
      </div>

      {/* Theme label */}
      <div className="text-center">
        <span className="text-sm text-game-text-muted">Track {selectedRound}:</span>{" "}
        <span className="font-medium text-game-text">{theme?.theme ?? "—"}</span>
      </div>

      {/* Leaderboard entries */}
      {leaderboard.entries.length === 0 ? (
        <div className="text-center py-6 text-game-text-muted">
          No submissions yet for this track
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {leaderboard.entries.map((entry, index) => (
            <motion.div
              key={entry.playerId}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.03 }}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
                entry.playerId === viewerId ? "bg-game-interactive/20" : "bg-game-secondary/50"
              }`}
            >
              <span
                className={`w-6 text-sm font-bold ${
                  index === 0
                    ? "text-yellow-500"
                    : index === 1
                      ? "text-gray-400"
                      : index === 2
                        ? "text-amber-600"
                        : "text-game-text-muted"
                }`}
              >
                {index === 0 ? "👑" : `#${index + 1}`}
              </span>
              <div className="flex-1 min-w-0">
                <span className="font-medium text-game-text truncate block">{entry.username}</span>
                <span className="text-xs text-game-text-muted truncate block">
                  "{entry.songTitle}"
                </span>
              </div>
              <span
                className={`font-bold ${
                  entry.score >= 8
                    ? "text-game-success"
                    : entry.score >= 6
                      ? "text-game-warning"
                      : "text-game-text-muted"
                }`}
              >
                {entry.score}/10
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Album leaderboard view */
function AlbumLeaderboardView() {
  const state = useSongwriterIdolStore((s) => s.state);
  const viewerId = useSongwriterIdolStore((s) => s.viewerId);
  const getAsset = useAsset();

  const leaderboard = state.albumLeaderboard;

  return (
    <div className="flex flex-col gap-2">
      {leaderboard.entries.length === 0 ? (
        <div className="text-center py-6 text-game-text-muted">
          No completed albums yet this season
        </div>
      ) : (
        leaderboard.entries.map((entry, index) => {
          const badge =
            entry.totalScore >= 90
              ? "badge-platinum"
              : entry.totalScore >= 75
                ? "badge-gold"
                : entry.totalScore >= 60
                  ? "badge-silver"
                  : "badge-rising-star";

          return (
            <motion.div
              key={entry.playerId}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.03 }}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg ${
                entry.playerId === viewerId ? "bg-game-interactive/20" : "bg-game-secondary/50"
              }`}
            >
              <span
                className={`w-6 text-sm font-bold ${
                  index === 0
                    ? "text-yellow-500"
                    : index === 1
                      ? "text-gray-400"
                      : index === 2
                        ? "text-amber-600"
                        : "text-game-text-muted"
                }`}
              >
                {index === 0 ? "👑" : `#${index + 1}`}
              </span>
              <Image src={getAsset(badge) || ""} className="w-6 h-6" />
              <div className="flex-1 min-w-0">
                <span className="font-medium text-game-text truncate block">{entry.username}</span>
                <span className="text-xs text-game-text-muted truncate block">
                  "{entry.albumName}"
                </span>
              </div>
              <span
                className={`font-bold ${
                  entry.totalScore >= 90
                    ? "text-game-success"
                    : entry.totalScore >= 75
                      ? "text-game-warning"
                      : "text-game-text-muted"
                }`}
              >
                {Math.round(entry.totalScore * 10) / 10}
              </span>
            </motion.div>
          );
        })
      )}
    </div>
  );
}

/** Leaderboard modal/view */
function LeaderboardView() {
  const setShowLeaderboard = useSongwriterIdolStore((s) => s.setShowLeaderboard);
  const leaderboardTab = useSongwriterIdolStore((s) => s.leaderboardTab);
  const setLeaderboardTab = useSongwriterIdolStore((s) => s.setLeaderboardTab);

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <div className="sticky top-0 z-10 bg-game-background">
        {/* Header */}
        <div className="flex items-center gap-3 px-3 py-2 border-b border-game-border">
          <button
            type="button"
            onClick={() => setShowLeaderboard(false)}
            className="flex items-center gap-1.5 px-2 py-1.5 -ml-2 rounded-lg text-game-text-muted hover:text-game-text hover:bg-game-secondary/50 transition-colors"
          >
            <Icon name={arrowLeftIcon} className="w-5 h-5" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <h2 className="flex-1 font-bold text-game-text text-right">Leaderboards</h2>
        </div>

        {/* Tab selector */}
        <div className="flex gap-2 px-3 py-2 border-b border-game-border">
          <button
            type="button"
            onClick={() => setLeaderboardTab("tracks")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              leaderboardTab === "tracks"
                ? "bg-game-interactive text-game-contrast"
                : "bg-game-secondary text-game-text-muted"
            }`}
          >
            Tracks
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardTab("album")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              leaderboardTab === "album"
                ? "bg-game-interactive text-game-contrast"
                : "bg-game-secondary text-game-text-muted"
            }`}
          >
            Albums
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-3 py-3">
        {leaderboardTab === "tracks" ? <TrackLeaderboardView /> : <AlbumLeaderboardView />}
      </div>
    </div>
  );
}

/** Tracklist view showing all rounds */
function Tracklist() {
  const action = useAction<SongwriterIdolAction>();
  const state = useSongwriterIdolStore((s) => s.state);
  const expandedTrack = useSongwriterIdolStore((s) => s.expandedTrack);
  const setExpandedTrack = useSongwriterIdolStore((s) => s.setExpandedTrack);
  const setSubmitting = useSongwriterIdolStore((s) => s.setSubmitting);
  const setShowLeaderboard = useSongwriterIdolStore((s) => s.setShowLeaderboard);
  const getAsset = useAsset();

  const handleSelectRound = async (round: number) => {
    setSubmitting(true);
    await action("select_round", round);
    setSubmitting(false);
  };

  // Build round list
  const rounds = Array.from({ length: state.totalRounds }, (_, i) => {
    const round = i + 1;
    const theme = state.roundThemes.find((t) => t.round === round);
    const track = state.tracks.find((t) => t.round === round);
    const isUnlocked = round <= state.currentUnlockedRound;
    return { round, theme, track, isUnlocked };
  });

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      {/* Album header */}
      <div className="sticky top-0 z-10 bg-game-background px-3 py-3 border-b border-game-border">
        {state.albumName ? (
          <div className="text-center">
            <h2 className="text-lg font-bold text-game-text">{state.albumName}</h2>
            {state.earnedBadge && (
              <div className="flex items-center justify-center gap-2 mt-1">
                <Image src={getAsset(state.earnedBadge.badge) || ""} className="w-6 h-6" />
                <span className="text-sm font-medium text-game-text-muted">
                  {state.earnedBadge.name}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowLeaderboard(true)}
              className="mt-2 text-sm text-game-interactive hover:underline"
            >
              View Leaderboards
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-game-text">Your Album</h2>
              <p className="text-xs text-game-text-muted">
                {state.tracks.length}/{state.totalRounds} tracks written
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xl font-bold text-game-text">
                  {Math.round(state.cumulativeScore * 10) / 10}
                </div>
                <div className="text-xs text-game-text-muted">/ 100 pts</div>
              </div>
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="p-2 rounded-lg bg-game-secondary text-game-text-muted hover:text-game-text transition-colors"
                aria-label="View Leaderboards"
              >
                <Icon name={trophyIcon} className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Round list */}
      <div id="tutorial-tracklist" className="px-3 py-3 flex flex-col gap-2">
        {rounds.map(({ round, theme, track, isUnlocked }) => (
          <RoundCard
            key={round}
            round={round}
            theme={theme}
            track={track}
            isUnlocked={isUnlocked}
            isExpanded={expandedTrack === round}
            onSelect={() => handleSelectRound(round)}
            onToggle={() => setExpandedTrack(expandedTrack === round ? null : round)}
          />
        ))}
      </div>

      {/* Can name album */}
      {state.canNameAlbum && <AlbumNaming />}
    </div>
  );
}

/** Album naming/renaming section */
function AlbumNaming() {
  const action = useAction<SongwriterIdolAction>();
  const albumNameInput = useSongwriterIdolStore((s) => s.albumNameInput);
  const setAlbumNameInput = useSongwriterIdolStore((s) => s.setAlbumNameInput);
  const setSubmitting = useSongwriterIdolStore((s) => s.setSubmitting);
  const isSubmitting = useSongwriterIdolStore((s) => s.isSubmitting);
  const state = useSongwriterIdolStore((s) => s.state);
  const [isEditing, setIsEditing] = React.useState(!state.albumName);

  const hasName = state.albumName !== null;
  const canSubmitName = albumNameInput.trim().length > 0 && !isSubmitting;
  const canFinish = hasName && !isSubmitting;

  // Initialize input with current album name when editing
  React.useEffect(() => {
    if (isEditing && state.albumName && albumNameInput === "") {
      setAlbumNameInput(state.albumName);
    }
  }, [isEditing, state.albumName, albumNameInput, setAlbumNameInput]);

  const handleSubmitName = async () => {
    if (!canSubmitName) return;
    setSubmitting(true);
    const actionName = hasName ? "rename_album" : "name_album";
    await action(actionName, albumNameInput.trim());
    setIsEditing(false);
  };

  const handleFinish = async () => {
    if (!canFinish) return;
    setSubmitting(true);
    await action("finish_album");
  };

  const handleStartEdit = () => {
    setAlbumNameInput(state.albumName ?? "");
    setIsEditing(true);
  };

  return (
    <div className="px-3 py-3 border-t border-game-border bg-game-highlight/10">
      <div className="text-center mb-3">
        <h3 className="text-lg font-bold text-game-text">🎉 All tracks complete!</h3>
        <p className="text-sm text-game-text-muted">
          Final Score: {Math.round(state.cumulativeScore * 10) / 10} / 100
        </p>
      </div>

      {isEditing ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={albumNameInput}
            onChange={(e) => setAlbumNameInput(e.target.value)}
            disabled={isSubmitting}
            maxLength={60}
            className="flex-1 px-3 py-2 rounded-lg bg-game-secondary border border-game-border text-game-text text-center font-medium placeholder:text-game-text-muted focus:outline-none focus:ring-2 focus:ring-game-interactive"
            placeholder="Name your album..."
          />
          <Button onClick={handleSubmitName} disabled={!canSubmitName}>
            {isSubmitting ? "..." : "Save"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleStartEdit}
            className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-game-secondary text-game-text hover:bg-game-secondary/80 transition-colors"
          >
            <span className="font-semibold">"{state.albumName}"</span>
            <Icon name={editIcon} className="w-4 h-4 text-game-text-muted" />
          </button>
          <Button onClick={handleFinish} disabled={!canFinish} className="w-full">
            {isSubmitting ? "Finishing..." : "Finish Album"}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Build the Reddit comment body for a single submitted track */
function buildTrackCommentBody(track: Track): string {
  const score = track.score;
  const scoreLine = score
    ? `Score: ${score.total}/10 — Clarity ${score.clarity} • Creativity ${score.creativity} • Emotion ${score.emotionVibe} • Structure ${score.structure}`
    : "Score: —";
  const commentaryLine = score ? `\n"${score.commentary}"` : "";
  return [
    `🎵 Round ${track.round}: "${track.title}"`,
    `Theme: ${track.theme}`,
    "",
    "Verse 1:",
    track.verse1,
    "",
    "Pre-Chorus:",
    track.preChorus,
    "",
    "Chorus:",
    track.chorus,
    "",
    scoreLine + commentaryLine,
  ].join("\n");
}

/** Build the Reddit comment body for a completed album */
function buildAlbumCommentBody(
  albumName: string,
  seasonName: string,
  tracks: Track[],
  totalScore: number,
  badgeName: string | null,
): string {
  const orderedTracks = [...tracks].sort((a, b) => a.round - b.round);
  const trackLines = orderedTracks.map((t) => {
    const score = t.score?.total ?? "—";
    return `${t.round}. "${t.title}" — ${t.theme} — ${score}/10`;
  });
  const totalLine = `Final score: ${Math.round(totalScore * 10) / 10}/100${
    badgeName ? ` — ${badgeName}` : ""
  }`;
  return [`💿 "${albumName}" (${seasonName})`, totalLine, "", ...trackLines].join("\n");
}

interface ShareCommentDialogProps {
  title: string;
  subtitle: string;
  preview: string;
  postLabel: string;
  onPost: () => void;
  onSkip: () => void;
  isPosting: boolean;
}

/** Share dialog showing a preview of the comment that will be posted */
function ShareCommentDialog({
  title,
  subtitle,
  preview,
  postLabel,
  onPost,
  onSkip,
  isPosting,
}: ShareCommentDialogProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-game-background/60"
      onClick={onSkip}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 400, damping: 35 }}
        className="bg-game-background rounded-t-xl shadow-xl w-full max-w-lg flex flex-col overflow-hidden max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-4 pb-2">
          <h3 className="text-sm font-semibold text-game-text mb-1">{title}</h3>
          <p className="text-xs text-game-text-muted">{subtitle}</p>
        </div>

        <div className="px-4 pb-3 flex-1 overflow-y-auto">
          <pre className="whitespace-pre-wrap font-sans text-xs text-game-text bg-game-secondary rounded-lg p-3 leading-relaxed">
            {preview}
          </pre>
        </div>

        <div className="px-4 pb-4 flex gap-2 border-t border-game-border pt-3">
          <Button
            variant="secondary"
            onClick={onSkip}
            disabled={isPosting}
            className="flex-1"
            size="sm"
          >
            Skip
          </Button>
          <Button onClick={onPost} disabled={isPosting} className="flex-1" size="sm">
            {isPosting ? "Posting..." : postLabel}
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Main game client */
export function TenTrackTrialsClient() {
  const { state, viewerId, isComplete } = useGameState<SongwriterIdolClientState>();
  const sync = useSongwriterIdolStore((s) => s.sync);
  const isSubmitting = useSongwriterIdolStore((s) => s.isSubmitting);
  const clearForm = useSongwriterIdolStore((s) => s.clearForm);
  const storeState = useSongwriterIdolStore((s) => s.state);
  const showLeaderboard = useSongwriterIdolStore((s) => s.showLeaderboard);
  const platform = usePlatform();

  const [shareTrack, setShareTrack] = React.useState<Track | null>(null);
  const [shareAlbum, setShareAlbum] = React.useState(false);
  const [isPostingComment, setIsPostingComment] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const lastSeenTrackCountRef = React.useRef<number | null>(null);
  const previousIsCompleteRef = React.useRef(isComplete);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  // Clear form when exiting writing mode
  React.useEffect(() => {
    if (state.activeWritingRound === null) {
      clearForm();
    }
  }, [state.activeWritingRound, clearForm]);

  // Offer to share each newly submitted track (skip initial sync and sessions without postComment)
  React.useEffect(() => {
    const count = state.tracks.length;
    if (lastSeenTrackCountRef.current === null) {
      lastSeenTrackCountRef.current = count;
      return;
    }
    if (count > lastSeenTrackCountRef.current && platform?.postComment) {
      const newest = [...state.tracks].sort(
        (a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0),
      )[0];
      if (newest) {
        setShareAlbum(false);
        setShareTrack(newest);
      }
    }
    lastSeenTrackCountRef.current = count;
  }, [state.tracks, platform]);

  // Offer to share the completed album only when the match transitions to complete.
  React.useEffect(() => {
    const justCompleted = !previousIsCompleteRef.current && isComplete;
    if (justCompleted && platform?.postComment && state.albumName) {
      setShareTrack(null);
      setShareAlbum(true);
    }
    previousIsCompleteRef.current = isComplete;
  }, [isComplete, platform, state.albumName]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const postComment = React.useCallback(
    async (text: string, onDone: () => void) => {
      if (!platform?.postComment) return;
      setIsPostingComment(true);
      try {
        await platform.postComment({ text });
        setToastMessage("Comment posted!");
        onDone();
      } catch (err) {
        console.error("Failed to post comment:", err);
        setToastMessage("Failed to post comment");
      } finally {
        setIsPostingComment(false);
      }
    },
    [platform],
  );

  const handlePostTrack = React.useCallback(() => {
    if (!shareTrack) return;
    void postComment(buildTrackCommentBody(shareTrack), () => setShareTrack(null));
  }, [shareTrack, postComment]);

  const handlePostAlbum = React.useCallback(() => {
    if (!state.albumName) return;
    const body = buildAlbumCommentBody(
      state.albumName,
      state.seasonName,
      state.tracks,
      state.cumulativeScore,
      state.earnedBadge?.name ?? null,
    );
    void postComment(body, () => setShareAlbum(false));
  }, [
    state.albumName,
    state.seasonName,
    state.tracks,
    state.cumulativeScore,
    state.earnedBadge,
    postComment,
  ]);

  const isWriting = storeState.activeWritingRound !== null;

  // Determine which view to show
  const renderView = () => {
    if (showLeaderboard) {
      return <LeaderboardView />;
    }
    if (isWriting) {
      return <LyricEditor />;
    }
    return <Tracklist />;
  };

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col h-full">
        {renderView()}

        <AnimatePresence>
          {shareTrack && (
            <ShareCommentDialog
              title="Share your track?"
              subtitle="Post this song and score as a comment on this thread."
              preview={buildTrackCommentBody(shareTrack)}
              postLabel="Post Song"
              onPost={handlePostTrack}
              onSkip={() => setShareTrack(null)}
              isPosting={isPostingComment}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {shareAlbum && state.albumName && (
            <ShareCommentDialog
              title="Share your album?"
              subtitle="Post your final tracklist and score as a comment on this thread."
              preview={buildAlbumCommentBody(
                state.albumName,
                state.seasonName,
                state.tracks,
                state.cumulativeScore,
                state.earnedBadge?.name ?? null,
              )}
              postLabel="Post Album"
              onPost={handlePostAlbum}
              onSkip={() => setShareAlbum(false)}
              isPosting={isPostingComment}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-game-primary text-game-contrast text-sm font-medium shadow-lg"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading overlay */}
        <LoadingOverlay
          visible={isSubmitting}
          icon={headCogIcon}
          message="The judges are listening..."
        />
      </div>
    </GameShell>
  );
}

export default TenTrackTrialsClient;
