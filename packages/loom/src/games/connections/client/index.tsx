import {
  Button,
  GameShell,
  Meter,
  Timer,
  useAction,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import circleIcon from "@iconify-icons/mdi/circle";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type {
  ClientBoardWord,
  ClientCategory,
  ConnectionsAction,
  ConnectionsClientState,
} from "../state";
import { useConnectionsStore } from "./store";

function HeaderContent() {
  const timerStartedAt = useConnectionsStore((s) => s.state.timerStartedAt);
  const isComplete = useConnectionsStore((s) => s.isComplete);
  const elapsed = React.useMemo(
    () => (timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0),
    [timerStartedAt],
  );

  return (
    <div className="flex items-center justify-center w-full px-2 text-game-text-on-primary">
      <Timer
        elapsed={elapsed}
        direction={isComplete ? "frozen" : "up"}
        className="text-lg font-bold"
      />
    </div>
  );
}

function SolvedCategory({ category }: { category: ClientCategory }) {
  return (
    <motion.div
      initial={{ scaleY: 0, opacity: 0 }}
      animate={{ scaleY: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 25 }}
      className="rounded-lg px-4 py-3 text-center"
      style={{ backgroundColor: category.color }}
    >
      <div className="font-bold text-sm text-game-text">{category.name}</div>
      <div className="text-xs text-game-text mt-0.5">{category.words.join(", ")}</div>
    </motion.div>
  );
}

function WordTile({
  word,
  selected,
  disabled,
  onTap,
}: {
  word: ClientBoardWord;
  selected: boolean;
  disabled: boolean;
  onTap: () => void;
}) {
  return (
    <motion.button
      layout
      whileTap={disabled ? undefined : { scale: 0.95 }}
      onClick={disabled ? undefined : onTap}
      disabled={disabled}
      className={`rounded-lg font-semibold text-xs leading-tight flex items-center justify-center
        min-h-[3.5rem] px-1 transition-colors select-none
        ${selected ? "bg-game-text text-game-contrast" : "bg-game-secondary text-game-text"}
        ${disabled ? "opacity-50 cursor-default" : "cursor-pointer active:brightness-95"}
      `}
    >
      {word.word}
    </motion.button>
  );
}

function Board() {
  const storeState = useConnectionsStore((s) => s.state);
  const selected = useConnectionsStore((s) => s.selected);
  const isComplete = useConnectionsStore((s) => s.isComplete);
  const toggleWord = useConnectionsStore((s) => s.toggleWord);
  const shuffleBoard = useConnectionsStore((s) => s.shuffleBoard);
  const action = useAction<ConnectionsAction>();
  const clearSelection = useConnectionsStore((s) => s.clearSelection);

  const handleSubmit = async () => {
    if (selected.size !== 4) return;
    const indices = Array.from(selected);
    await action("guess", indices);
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      <AnimatePresence mode="popLayout">
        {storeState.solvedCategories.map((cat) => (
          <SolvedCategory key={cat.name} category={cat} />
        ))}
      </AnimatePresence>

      {storeState.board.length > 0 && (
        <div id="tutorial-word-grid" className="grid grid-cols-4 gap-1.5">
          {storeState.board.map((word) => (
            <WordTile
              key={word.word}
              word={word}
              selected={selected.has(word.index)}
              disabled={isComplete}
              onTap={() => toggleWord(word.index)}
            />
          ))}
        </div>
      )}

      {!isComplete && storeState.board.length > 0 && (
        <>
          <div id="tutorial-mistakes" className="flex items-center justify-center gap-2">
            <span className="text-xs font-medium text-game-text-muted uppercase tracking-wide">
              Mistakes remaining
            </span>
            <Meter
              value={storeState.mistakesRemaining}
              max={4}
              icon={circleIcon}
              iconClassName="w-3 h-3 text-game-text"
            />
          </div>
          <div className="flex items-center justify-center gap-2 mt-1">
            <Button size="sm" variant="outline" className="rounded-full" onClick={shuffleBoard}>
              Shuffle
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-full"
              onClick={clearSelection}
              disabled={selected.size === 0}
            >
              Deselect All
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              onClick={handleSubmit}
              disabled={selected.size !== 4}
            >
              Submit
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ResultBanner({ won }: { won: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={`text-center py-3 px-4 rounded-lg font-bold text-xl shadow-lg ${
        won ? "bg-game-success text-game-contrast" : "bg-game-error text-game-contrast"
      }`}
    >
      {won ? "Nice work!" : "Better luck next time"}
    </motion.div>
  );
}

const TUTORIAL_HINTS = [
  {
    id: "tutorial-word-grid",
    hint: "Tap words to select them. Find four that share something in common.",
  },
  { id: "tutorial-mistakes", hint: "You have 4 chances. Each wrong guess costs one dot." },
];

export function ConnectionsClient() {
  const { state, viewerId, isComplete } = useGameState<ConnectionsClientState>();
  const sync = useConnectionsStore((s) => s.sync);
  const storeState = useConnectionsStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const won = isComplete && storeState.mistakesRemaining > 0;

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col gap-3 py-3 px-1">
        <div className="text-center">
          <p className="text-sm text-game-text-muted">Create four groups of four</p>
        </div>

        <Board />

        <AnimatePresence>
          {isComplete && (
            <div className="mt-2">
              <ResultBanner won={won} />
            </div>
          )}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}

export default ConnectionsClient;
