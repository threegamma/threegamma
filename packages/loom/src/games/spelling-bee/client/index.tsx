import {
  Button,
  GameShell,
  Modal,
  useAction,
  useActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import { RANK_THRESHOLDS, RANKS } from "../constants";
import { getRank } from "../shared";
import type { SpellingBeeAction, SpellingBeeClientState } from "../state";
import { useSpellingBeeStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-honeycomb",
    hint: "Tap letters to build words. The center letter must be in every word.",
  },
  {
    id: "tutorial-progress",
    hint: "Earn points to climb ranks. Tap the bar to see all thresholds.",
  },
];

function RankDisplay({ rank }: { rank: string }) {
  return (
    <span
      className="font-medium text-game-accent inline-block overflow-hidden"
      style={{ height: "1.25em" }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={rank}
          className="inline-block"
          initial={{ y: "-100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
        >
          {rank}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function ProgressBar() {
  const [showRanks, setShowRanks] = React.useState(false);
  const score = useSpellingBeeStore((s) => s.state.score);
  const maxScore = useSpellingBeeStore((s) => s.state.maxScore);
  const foundWords = useSpellingBeeStore((s) => s.state.foundWords);
  const rank = getRank(score, maxScore);

  const numSegments = RANK_THRESHOLDS.length;
  const segmentWidth = 100 / numSegments;

  const currentPercentage = maxScore > 0 ? (score / maxScore) * 100 : 0;

  let fillWidth = 0;
  if (foundWords.length > 0) {
    let completedSegments = 0;
    let progressInSegment = 0;

    for (let i = 0; i < RANK_THRESHOLDS.length; i++) {
      const segmentStart = RANK_THRESHOLDS[i];
      const segmentEnd = i < RANK_THRESHOLDS.length - 1 ? RANK_THRESHOLDS[i + 1] : 100;

      if (currentPercentage >= segmentEnd) {
        completedSegments = i + 1;
      } else if (currentPercentage >= segmentStart) {
        completedSegments = i;
        const segmentRange = segmentEnd - segmentStart;
        progressInSegment =
          segmentRange > 0 ? (currentPercentage - segmentStart) / segmentRange : 0;
        break;
      }
    }

    fillWidth = (completedSegments + progressInSegment) * segmentWidth;
  }

  const tickPositions = Array.from(
    { length: numSegments - 1 },
    (_, i) => ((i + 1) / numSegments) * 100,
  );

  return (
    <div id="tutorial-progress" className="relative w-full px-4 py-2">
      <div className="flex justify-between items-center mb-1 text-sm">
        <RankDisplay rank={rank} />
        <span className="text-game-text-muted">{score} pts</span>
      </div>
      <button
        type="button"
        onClick={() => setShowRanks(true)}
        className="relative w-full h-2 bg-game-secondary rounded-full overflow-hidden"
      >
        <div
          className="h-full bg-game-primary transition-all duration-300"
          style={{ width: `${fillWidth}%` }}
        />
        {tickPositions.map((pos, i) => (
          <div
            key={i}
            className="absolute top-0 bottom-0 w-0.5 bg-game-surface"
            style={{ left: `${pos}%` }}
          />
        ))}
      </button>

      <Modal open={showRanks} onClose={() => setShowRanks(false)} title="Rank Thresholds">
        <div className="space-y-1">
          {[...RANKS].reverse().map((r) => {
            const pointsNeeded = maxScore > 0 ? Math.ceil((r.threshold / 100) * maxScore) : 0;
            const isCurrentRank = r.name === rank;
            return (
              <div
                key={r.name}
                className={`flex justify-between items-center px-2 py-1 rounded ${
                  isCurrentRank
                    ? "bg-game-highlight text-game-accent font-medium"
                    : "text-game-text-muted"
                }`}
              >
                <span>{r.name}</span>
                <span className="text-sm">{pointsNeeded} pts</span>
              </div>
            );
          })}
        </div>
        <Button
          variant="ghost"
          onClick={() => setShowRanks(false)}
          className="w-full mt-4 bg-game-highlight text-game-accent hover:bg-game-highlight/80"
        >
          Close
        </Button>
      </Modal>
    </div>
  );
}

function FoundWordsDropdown() {
  const [expanded, setExpanded] = React.useState(false);
  const foundWords = useSpellingBeeStore((s) => s.state.foundWords);

  return (
    <div className="relative w-full px-4">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1 py-1 text-game-text-muted hover:text-game-text transition-colors"
      >
        <span className="text-xs">
          {foundWords.length} word{foundWords.length !== 1 ? "s" : ""} found
        </span>
        <span
          className="text-xs transition-transform duration-200"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0deg)" }}
        >
          ▼
        </span>
      </button>
      {expanded && (
        <div className="absolute left-4 right-4 top-full z-10 mt-1 max-h-32 overflow-y-auto bg-game-surface rounded-lg shadow-lg border border-game-border p-2">
          <div className="grid grid-cols-3 gap-x-2 gap-y-0.5 text-sm text-game-text">
            {[...foundWords].sort().map((word) => (
              <span key={word} className="truncate">
                {word}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BlinkingCursor() {
  const [visible, setVisible] = React.useState(true);

  React.useEffect(() => {
    const interval = setInterval(() => {
      setVisible((v) => !v);
    }, 530);
    return () => clearInterval(interval);
  }, []);

  return (
    <span className="text-2xl font-bold text-game-primary" style={{ opacity: visible ? 1 : 0 }}>
      |
    </span>
  );
}

function WordDisplay() {
  const selectedLetters = useSpellingBeeStore((s) => s.selectedLetters);
  const centerLetter = useSpellingBeeStore((s) => s.state.centerLetter);

  return (
    <div className="flex justify-center items-center h-12 min-w-[200px]">
      <div className="flex items-center gap-0.5">
        {selectedLetters.map((letter, i) => (
          <span
            key={i}
            className={`text-2xl font-bold uppercase ${
              letter.toLowerCase() === centerLetter.toLowerCase()
                ? "text-game-primary"
                : "text-game-text"
            }`}
          >
            {letter}
          </span>
        ))}
        <BlinkingCursor />
      </div>
    </div>
  );
}

const HEX_WIDTH = 64;
const HEX_HEIGHT = HEX_WIDTH / 0.866;
const GAP = 4;

function HexTile({
  letter,
  isCenter,
  onClick,
}: {
  letter: string;
  isCenter?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex items-center justify-center
        text-xl font-bold uppercase
        transition-all duration-150
        active:scale-95
        ${
          isCenter
            ? "bg-game-primary text-game-contrast hover:bg-game-interactive-active"
            : "bg-game-secondary text-game-text hover:bg-game-border"
        }
      `}
      style={{
        width: HEX_WIDTH,
        height: HEX_HEIGHT,
        clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)",
      }}
    >
      {letter}
    </button>
  );
}

function HoneycombGrid() {
  const centerLetter = useSpellingBeeStore((s) => s.state.centerLetter);
  const surroundingLetters = useSpellingBeeStore((s) => s.state.surroundingLetters);
  const selectLetter = useSpellingBeeStore((s) => s.selectLetter);

  const handleTap = (letter: string) => {
    selectLetter(letter);
  };

  const hSpacing = HEX_WIDTH + GAP;
  const vSpacing = HEX_HEIGHT * 0.75 + GAP;

  const surroundingPositions = [
    { x: hSpacing * 0.5, y: -vSpacing },
    { x: hSpacing * 1, y: 0 },
    { x: hSpacing * 0.5, y: vSpacing },
    { x: -hSpacing * 0.5, y: vSpacing },
    { x: -hSpacing * 1, y: 0 },
    { x: -hSpacing * 0.5, y: -vSpacing },
  ];

  const gridWidth = hSpacing * 2 + HEX_WIDTH;
  const gridHeight = vSpacing * 2 + HEX_HEIGHT;
  const centerX = gridWidth / 2;
  const centerY = gridHeight / 2;

  return (
    <div
      id="tutorial-honeycomb"
      className="relative"
      style={{ width: gridWidth, height: gridHeight }}
    >
      {/* Center hex */}
      <div
        style={{
          position: "absolute",
          left: centerX - HEX_WIDTH / 2,
          top: centerY - HEX_HEIGHT / 2,
        }}
      >
        <HexTile letter={centerLetter} isCenter onClick={() => handleTap(centerLetter)} />
      </div>

      {/* Surrounding hexes */}
      {surroundingLetters.map((letter, index) => {
        const pos = surroundingPositions[index];
        if (!pos || !letter) return null;
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: centerX + pos.x - HEX_WIDTH / 2,
              top: centerY + pos.y - HEX_HEIGHT / 2,
            }}
          >
            <HexTile letter={letter} onClick={() => handleTap(letter)} />
          </div>
        );
      })}
    </div>
  );
}

function ActionButtons() {
  const action = useAction<SpellingBeeAction>();
  const selectedLetters = useSpellingBeeStore((s) => s.selectedLetters);
  const deleteLetter = useSpellingBeeStore((s) => s.deleteLetter);
  const clearLetters = useSpellingBeeStore((s) => s.clearLetters);
  const shuffleLetters = useSpellingBeeStore((s) => s.shuffleLetters);

  const handleSubmit = () => {
    const word = selectedLetters.join("");
    void action("submit", word);
    clearLetters();
  };

  const handleShuffle = () => {
    shuffleLetters();
    void action("shuffle");
  };

  const handleGiveUp = () => {
    void action("give_up");
  };

  return (
    <div className="flex flex-col gap-3 w-full px-4 mt-4">
      <Button size="lg" onClick={handleSubmit} className="w-full">
        Enter
      </Button>

      <div className="flex items-center justify-center gap-2">
        <Button
          variant="secondary"
          size="icon"
          onClick={deleteLetter}
          disabled={selectedLetters.length === 0}
          aria-label="Delete"
        >
          ⌫
        </Button>
        <Button
          variant="ghost"
          onClick={handleGiveUp}
          className="bg-game-highlight hover:bg-game-highlight/80"
        >
          Give Up
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleShuffle}
          aria-label="Shuffle"
          className="bg-game-highlight hover:bg-game-highlight/80"
        >
          🔀
        </Button>
      </div>
    </div>
  );
}

function ConfirmGiveUp() {
  const action = useAction<SpellingBeeAction>();

  return (
    <div className="flex flex-col items-center justify-center gap-6 h-full py-8">
      <div className="text-lg font-medium text-game-text">Give up?</div>
      <div className="flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon"
          onClick={() => action("cancel_give_up")}
          aria-label="Go back"
        >
          ←
        </Button>
        <Button onClick={() => action("confirm_give_up")}>Yes, I Surrender</Button>
      </div>
    </div>
  );
}

function PlayArea() {
  const confirmActions = useActions<SpellingBeeAction>("confirm_give_up");
  const isComplete = useSpellingBeeStore((s) => s.isComplete);

  if (confirmActions.length > 0) {
    return <ConfirmGiveUp />;
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 h-full py-4">
      <WordDisplay />
      <HoneycombGrid />
      {!isComplete && <ActionButtons />}
    </div>
  );
}

export function SpellingBeeClient() {
  const { state, viewerId, isComplete } = useGameState<SpellingBeeClientState>();
  const sync = useSpellingBeeStore((s) => s.sync);
  const clearLetters = useSpellingBeeStore((s) => s.clearLetters);

  useTutorialHints(TUTORIAL_HINTS);

  const prevFoundWordsRef = React.useRef(state.foundWords.length);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);

    if (state.foundWords.length > prevFoundWordsRef.current) {
      clearLetters();
    }
    prevFoundWordsRef.current = state.foundWords.length;
  }, [state, viewerId, isComplete, sync, clearLetters]);

  return (
    <GameShell>
      <div className="flex flex-col h-full">
        <ProgressBar />
        <FoundWordsDropdown />
        <div className="flex-1 flex items-center justify-center">
          <PlayArea />
        </div>
      </div>
    </GameShell>
  );
}

export default SpellingBeeClient;
