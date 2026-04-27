import {
  Button,
  cn,
  GameShell,
  Timer,
  useAction,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { EvaluatedGuess, MastermindAction, MastermindClientState, PegColor } from "../state";
import { CODE_LENGTH, COLOR_HEX, COLORS } from "../state";
import { useMastermindStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-colors", hint: "Tap colors to build your guess. Fill all 4 slots, then submit." },
  {
    id: "tutorial-board",
    hint: "Black peg = right color, right spot. White peg = right color, wrong spot.",
  },
  { id: "tutorial-guesses", hint: "You have 10 attempts to crack the code." },
];

function MastermindTimer() {
  const timerStartedAt = useMastermindStore((s) => s.state.timerStartedAt);
  const timerEndedAt = useMastermindStore((s) => s.state.timerEndedAt);
  const isComplete = useMastermindStore((s) => s.isComplete);

  const elapsed = React.useMemo(() => {
    if (!timerStartedAt) return 0;
    if (timerEndedAt) return Math.floor((timerEndedAt - timerStartedAt) / 1000);
    return Math.floor((Date.now() - timerStartedAt) / 1000);
  }, [timerStartedAt, timerEndedAt]);

  return (
    <Timer
      elapsed={elapsed}
      direction={isComplete ? "frozen" : "up"}
      className="text-sm font-bold text-game-text-on-primary"
    />
  );
}

/** Colored circle for displaying a peg in a guess row or the current guess. */
function ColorTile({ color, empty }: { color?: PegColor; empty?: boolean }) {
  return (
    <div
      className={cn(
        "w-9 h-9 rounded-lg",
        empty ? "border-2 border-dashed border-game-border" : "border border-game-border/10",
      )}
      style={color ? { backgroundColor: COLOR_HEX[color] } : undefined}
    />
  );
}

/** Tappable color option for building a guess. */
function OptionButton({
  color,
  onTap,
  disabled,
}: {
  color: PegColor;
  onTap: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.85 }}
      onClick={disabled ? undefined : onTap}
      disabled={disabled}
      className="w-11 h-11 rounded-full border-2 border-game-border/15 shadow-sm transition-opacity disabled:opacity-30 cursor-pointer disabled:cursor-default"
      style={{ backgroundColor: COLOR_HEX[color] }}
      aria-label={color}
    />
  );
}

/** Compact 2×2 grid showing exact (filled) and color (outlined) match pegs. */
function FeedbackPegs({ exact, colorMatch }: { exact: number; colorMatch: number }) {
  const pegs: ("exact" | "color" | "empty")[] = [];
  for (let i = 0; i < exact; i++) pegs.push("exact");
  for (let i = 0; i < colorMatch; i++) pegs.push("color");
  while (pegs.length < CODE_LENGTH) pegs.push("empty");

  return (
    <div className="grid grid-cols-2 gap-1 w-fit">
      {pegs.map((type, i) => (
        <div
          key={i}
          className={cn(
            "w-3 h-3 rounded-full",
            type === "exact" && "bg-game-text",
            type === "color" && "border-2 border-game-text bg-transparent",
            type === "empty" && "bg-game-border",
          )}
        />
      ))}
    </div>
  );
}

/** A completed guess row: colored tiles + feedback pegs. */
function GuessRow({ guess, index }: { guess: EvaluatedGuess; index: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-game-text-muted w-5 text-right tabular-nums">{index + 1}</span>
      <div className="flex gap-1.5">
        {guess.colors.map((c, i) => (
          <ColorTile key={i} color={c} />
        ))}
      </div>
      <FeedbackPegs exact={guess.feedback.exact} colorMatch={guess.feedback.colorMatch} />
    </div>
  );
}

/** The current guess being built: filled slots + empty placeholders. */
function CurrentGuessRow() {
  const currentGuess = useMastermindStore((s) => s.currentGuess);
  const guessNumber = useMastermindStore((s) => s.state.guesses.length + 1);

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-game-text-muted w-5 text-right tabular-nums">
        {guessNumber}
      </span>
      <div className="flex gap-1.5">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <ColorTile key={i} color={currentGuess[i]} empty={i >= currentGuess.length} />
        ))}
      </div>
      <div className="invisible">
        <FeedbackPegs exact={0} colorMatch={0} />
      </div>
    </div>
  );
}

/** Secret code reveal shown at game end. */
function SecretCodeReveal({ code }: { code: PegColor[] }) {
  return (
    <div className="flex flex-col items-center gap-3 py-3 px-2">
      <span className="text-xs text-game-text-muted">The code was</span>
      <div className="flex gap-1.5">
        {code.map((c, i) => (
          <ColorTile key={i} color={c} />
        ))}
      </div>
    </div>
  );
}

/** Guess history board + current guess slot. */
function Board() {
  const guesses = useMastermindStore((s) => s.state.guesses);
  const isComplete = useMastermindStore((s) => s.isComplete);
  const boardRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (boardRef.current) {
      boardRef.current.scrollTop = boardRef.current.scrollHeight;
    }
  }, [guesses.length]);

  return (
    <div
      id="tutorial-board"
      ref={boardRef}
      className="flex flex-col gap-2 overflow-y-auto max-h-[60vh] py-1"
    >
      {guesses.map((g, i) => (
        <GuessRow key={i} guess={g} index={i} />
      ))}
      {!isComplete && <CurrentGuessRow />}
    </div>
  );
}

/** Color picker + action buttons. */
function PlayerControls() {
  const addColor = useMastermindStore((s) => s.addColor);
  const removeLastColor = useMastermindStore((s) => s.removeLastColor);
  const clearGuess = useMastermindStore((s) => s.clearGuess);
  const currentGuess = useMastermindStore((s) => s.currentGuess);
  const isComplete = useMastermindStore((s) => s.isComplete);
  const action = useAction<MastermindAction>();

  const handleSubmit = () => {
    if (currentGuess.length !== CODE_LENGTH) return;
    void action("guess", currentGuess);
  };

  const isFull = currentGuess.length === CODE_LENGTH;

  return (
    <div className="flex flex-col gap-3 items-center">
      <div id="tutorial-colors" className="flex gap-2 justify-center">
        {COLORS.map((c) => (
          <OptionButton
            key={c}
            color={c}
            onTap={() => addColor(c)}
            disabled={isComplete || isFull}
          />
        ))}
      </div>
      <div className="flex gap-2 justify-center">
        <Button
          size="sm"
          variant="outline"
          className="rounded-full"
          onClick={removeLastColor}
          disabled={isComplete || currentGuess.length === 0}
        >
          Undo
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="rounded-full"
          onClick={clearGuess}
          disabled={isComplete || currentGuess.length === 0}
        >
          Clear
        </Button>
        <Button
          size="sm"
          className="rounded-full"
          onClick={handleSubmit}
          disabled={isComplete || !isFull}
        >
          Submit
        </Button>
      </div>
    </div>
  );
}

function GuessesRemaining() {
  const remaining = useMastermindStore((s) => s.state.guessesRemaining);

  return (
    <div id="tutorial-guesses" className="flex items-center justify-center gap-2">
      <span className="text-xs font-medium text-game-text-muted uppercase tracking-wide">
        Guesses remaining
      </span>
      <span className="text-sm font-bold text-game-text tabular-nums">{remaining}</span>
    </div>
  );
}

function ResultBanner({ won }: { won: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={cn(
        "text-center py-3 px-4 rounded-lg font-bold text-lg",
        won ? "bg-game-success text-game-contrast" : "bg-game-error text-game-contrast",
      )}
    >
      {won ? "Code cracked!" : "Out of guesses"}
    </motion.div>
  );
}

export function MastermindClient() {
  const { state, viewerId, isComplete } = useGameState<MastermindClientState>();
  const sync = useMastermindStore((s) => s.sync);
  const storeState = useMastermindStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<MastermindTimer />}>
      <div className="flex flex-col h-full">
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="flex flex-col items-center gap-3 py-3 px-3">
            {!isComplete && <GuessesRemaining />}

            <Board />

            <AnimatePresence>
              {isComplete && (
                <>
                  {!storeState.won && storeState.secretCode && (
                    <SecretCodeReveal code={storeState.secretCode} />
                  )}
                  <ResultBanner won={storeState.won} />
                </>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div className="shrink-0 py-3">
          <PlayerControls />
        </div>
      </div>
    </GameShell>
  );
}

export default MastermindClient;
