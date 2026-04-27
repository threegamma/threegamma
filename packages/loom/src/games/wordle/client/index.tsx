import {
  AlphaKeyboard,
  cn,
  GameShell,
  Icon,
  Timer,
  useAction,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import timerIcon from "@iconify-icons/mdi/timer";
import { motion } from "framer-motion";
import React from "react";
import type { EvaluatedGuess, WordleAction, WordleClientState } from "../state";
import { useWordleStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-grid", hint: "Type a 5-letter word. Each row is one guess — you have 6 tries." },
  {
    id: "tutorial-grid",
    hint: "The color of the tiles will change to show how close your guess was to the word.",
  },
  { id: "tutorial-grid", hint: "Green = correct spot. Yellow = wrong spot. Gray = not in word." },
];

interface WordleCellProps {
  char: string;
  status?: "correct" | "present" | "absent";
  isPending?: boolean;
  flipDelay?: number;
  shouldAnimate?: boolean;
}

function WordleCell({ char, status, isPending, flipDelay = 0, shouldAnimate }: WordleCellProps) {
  const [isFlipped, setIsFlipped] = React.useState(!shouldAnimate && !!status);

  React.useEffect(() => {
    if (shouldAnimate && status) {
      const timer = setTimeout(() => {
        setIsFlipped(true);
      }, flipDelay * 1000);
      return () => clearTimeout(timer);
    }
  }, [shouldAnimate, status, flipDelay]);

  return (
    <div className="w-12 h-12" style={{ perspective: "500px" }}>
      <motion.div
        className="w-full h-full relative"
        style={{ transformStyle: "preserve-3d" }}
        animate={{ rotateX: isFlipped ? 180 : 0 }}
        transition={{
          duration: 0.4,
          ease: [0.455, 0.03, 0.515, 0.955],
        }}
      >
        {/* Front face - unrevealed */}
        <motion.div
          className={cn(
            "absolute inset-0 flex items-center justify-center text-2xl font-bold rounded text-game-text border-2 border-game-border",
            isPending ? "bg-game-interactive" : "bg-game-secondary",
          )}
          style={{ backfaceVisibility: "hidden" }}
          initial={isPending ? { scale: 1.05 } : false}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        >
          {char}
        </motion.div>

        {/* Back face - revealed with color */}
        <div
          className={cn(
            "absolute inset-0 flex items-center justify-center text-2xl font-bold rounded text-game-contrast border-2",
            status === "correct" && "bg-game-success border-game-success",
            status === "present" && "bg-game-warning border-game-warning",
            status === "absent" && "bg-game-disabled border-game-disabled",
          )}
          style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}
        >
          {char}
        </div>
      </motion.div>
    </div>
  );
}

interface WordleRowProps {
  guess?: EvaluatedGuess;
  pendingGuess?: string;
  wordLength: number;
  isNewGuess?: boolean;
}

function WordleRow({ guess, pendingGuess, wordLength, isNewGuess }: WordleRowProps) {
  const [shouldAnimate] = React.useState(isNewGuess);
  const cells = [];
  const flipStagger = 0.2;

  for (let i = 0; i < wordLength; i++) {
    if (guess) {
      const letter = guess.letters[i];
      cells.push(
        <WordleCell
          key={i}
          char={letter.char}
          status={letter.status}
          flipDelay={i * flipStagger}
          shouldAnimate={shouldAnimate}
        />,
      );
    } else if (pendingGuess && i < pendingGuess.length) {
      cells.push(<WordleCell key={i} char={pendingGuess[i]} isPending />);
    } else {
      cells.push(<WordleCell key={i} char="" />);
    }
  }

  return <div className="flex gap-1.5 justify-center">{cells}</div>;
}

function WordleGrid() {
  const guesses = useWordleStore((s) => s.state.guesses);
  const maxGuesses = useWordleStore((s) => s.state.maxGuesses);
  const wordLength = useWordleStore((s) => s.state.wordLength);
  const currentGuess = useWordleStore((s) => s.currentGuess);
  const isComplete = useWordleStore((s) => s.isComplete);

  const prevGuessCount = React.useRef(0);
  const newGuessIndex = guesses.length > prevGuessCount.current ? guesses.length - 1 : -1;

  React.useEffect(() => {
    prevGuessCount.current = guesses.length;
  }, [guesses.length]);

  const rows = [];
  const currentRow = guesses.length;

  for (let i = 0; i < maxGuesses; i++) {
    if (i < guesses.length) {
      rows.push(
        <WordleRow
          key={`guess-${i}`}
          guess={guesses[i]}
          wordLength={wordLength}
          isNewGuess={i === newGuessIndex}
        />,
      );
    } else if (i === currentRow && !isComplete) {
      rows.push(
        <WordleRow key={`pending-${i}`} pendingGuess={currentGuess} wordLength={wordLength} />,
      );
    } else {
      rows.push(<WordleRow key={`empty-${i}`} wordLength={wordLength} />);
    }
  }

  return (
    <div id="tutorial-grid" className="flex flex-col gap-1.5">
      {rows}
    </div>
  );
}

function WordleTimer() {
  const timerStartedAt = useWordleStore((s) => s.state.timerStartedAt);
  const timerEndedAt = useWordleStore((s) => s.state.timerEndedAt);
  const isComplete = useWordleStore((s) => s.isComplete);

  const elapsed = React.useMemo(() => {
    if (!timerStartedAt) return 0;
    if (timerEndedAt) return Math.floor((timerEndedAt - timerStartedAt) / 1000);
    return Math.floor((Date.now() - timerStartedAt) / 1000);
  }, [timerStartedAt, timerEndedAt]);

  return (
    <span className="text-sm flex items-center gap-1">
      {isComplete && <Icon icon={timerIcon} className="text-sm" />}
      <Timer elapsed={elapsed} direction={timerEndedAt ? "frozen" : "up"} className="text-sm" />
    </span>
  );
}

function Keyboard() {
  const keyboardStates = useWordleStore((s) => s.state.keyboardStates);
  const currentGuess = useWordleStore((s) => s.currentGuess);
  const wordLength = useWordleStore((s) => s.state.wordLength);
  const isSubmitting = useWordleStore((s) => s.isSubmitting);
  const typeLetter = useWordleStore((s) => s.typeLetter);
  const backspace = useWordleStore((s) => s.backspace);
  const setSubmitting = useWordleStore((s) => s.setSubmitting);
  const action = useAction<WordleAction>();

  const handleSubmit = () => {
    if (currentGuess.length !== wordLength) return;
    setSubmitting(true);
    void action("guess", currentGuess);
  };

  const handleChange = (value: string) => {
    if (value.length > currentGuess.length) {
      typeLetter(value[value.length - 1]);
    } else {
      backspace();
    }
  };

  const canSubmit = currentGuess.length === wordLength && !isSubmitting;

  return (
    <AlphaKeyboard
      value={currentGuess}
      onChange={handleChange}
      onSubmit={handleSubmit}
      maxLength={wordLength}
      isLoading={isSubmitting}
      letters={keyboardStates}
      canSubmit={canSubmit}
    />
  );
}

function SecretWordReveal() {
  const secretWord = useWordleStore((s) => s.state.secretWord);

  return (
    <div className="flex flex-col items-center justify-center py-4">
      <span className="text-sm text-game-text-muted mb-1">The word was</span>
      <span className="text-2xl font-bold tracking-widest text-game-text">{secretWord}</span>
    </div>
  );
}

/**
 * Wordle React client component.
 */
export function WordleClient() {
  const { state, viewerId, isComplete } = useGameState<WordleClientState>();
  const sync = useWordleStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell
      headerContent={<WordleTimer />}
      keyboardArea={!isComplete ? <Keyboard /> : undefined}
    >
      <div className="flex flex-col items-center justify-center min-h-full py-6 px-3">
        <WordleGrid />
        {isComplete && !state.won && <SecretWordReveal />}
      </div>
    </GameShell>
  );
}

export default WordleClient;
