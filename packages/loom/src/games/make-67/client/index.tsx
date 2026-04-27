import { Button, cn, GameShell, Timer, useAction, useGameState } from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { MathAction, MathClientState, Operator } from "../state";
import { OPERATORS } from "../state";
import { useMathStore } from "./store";

function MathTimer() {
  const timerStartedAt = useMathStore((s) => s.state.timerStartedAt);
  const timerEndedAt = useMathStore((s) => s.state.timerEndedAt);
  const isComplete = useMathStore((s) => s.isComplete);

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

function OperatorSlot({
  operator,
  onCycle,
  disabled,
}: {
  operator: Operator | null;
  onCycle: () => void;
  disabled: boolean;
}) {
  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.9 }}
      onClick={disabled ? undefined : onCycle}
      disabled={disabled}
      className={cn(
        "w-12 h-12 flex items-center justify-center rounded-full text-2xl font-bold transition-all",
        operator
          ? "bg-game-primary text-game-contrast"
          : "bg-game-interactive border-2 border-dashed border-game-border text-game-text-muted",
        !disabled && "cursor-pointer active:scale-95",
        disabled && "opacity-50 cursor-default",
      )}
      aria-label={operator || "Select operator"}
    >
      {operator || "?"}
    </motion.button>
  );
}

function VerticalEquation() {
  const numbers = useMathStore((s) => s.state.numbers);
  const stateOperators = useMathStore((s) => s.state.operators);
  const localOperators = useMathStore((s) => s.localOperators);
  const setOperator = useMathStore((s) => s.setOperator);
  const isComplete = useMathStore((s) => s.isComplete);
  const target = useMathStore((s) => s.state.target);
  const hardMode = useMathStore((s) => s.hardMode);
  const action = useAction<MathAction>();

  // Use state operators if local isn't synced yet
  const operators = localOperators.length > 0 ? localOperators : stateOperators;

  // Calculate local result for immediate feedback (must be before any early returns)
  const localResult = React.useMemo(() => {
    if (numbers.length === 0 || operators.length === 0) return null;
    if (operators.some((op) => op === null)) return null;

    let result = numbers[0];
    for (let i = 0; i < operators.length; i++) {
      const op = operators[i];
      const num = numbers[i + 1];
      if (num === undefined) return null;

      switch (op) {
        case "+":
          result = result + num;
          break;
        case "-":
          result = result - num;
          break;
        case "×":
          result = result * num;
          break;
        case "÷":
          if (num === 0) return null;
          result = result / num;
          break;
      }
    }
    return result;
  }, [operators, numbers]);

  // Guard for initial render before state is synced
  if (numbers.length === 0 || operators.length === 0) {
    return <div className="text-game-text-muted">Loading...</div>;
  }

  const cycleOperator = (index: number) => {
    const current = operators[index];
    const currentIdx = current ? OPERATORS.indexOf(current) : -1;
    const nextIdx = (currentIdx + 1) % OPERATORS.length;
    const nextOp = OPERATORS[nextIdx];
    setOperator(index, nextOp);
    void action("set_operator", { index, operator: nextOp });
  };

  const allFilled = operators.every((op) => op !== null);
  const isCorrect = localResult === target;

  return (
    <fieldset
      className="flex flex-col items-end gap-1 border-none p-0 m-0"
      aria-label="Math expression"
    >
      {/* First number (no operator before it) */}
      <div className="text-5xl font-bold text-game-text tabular-nums pr-2">{numbers[0]}</div>

      {/* Remaining numbers with operators */}
      {numbers.slice(1).map((num, i) => (
        <div key={i} className="flex items-center gap-3">
          <OperatorSlot
            operator={operators[i]}
            onCycle={() => cycleOperator(i)}
            disabled={isComplete}
          />
          <div className="text-5xl font-bold text-game-text tabular-nums">{num}</div>
        </div>
      ))}

      {/* Horizontal line */}
      <div className="w-full h-1 bg-game-text mt-2" />

      {/* Target / Result */}
      <div className="flex items-center gap-2 mt-2 pr-2">
        {hardMode ? (
          // Hard mode: always show target 67
          <span className="text-5xl font-bold text-game-text tabular-nums">{target}</span>
        ) : (
          // Easy mode: show running total with color feedback
          <motion.span
            key={localResult ?? "empty"}
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            className={cn(
              "text-5xl font-bold tabular-nums",
              !allFilled
                ? "text-game-text-muted"
                : isCorrect
                  ? "text-game-success"
                  : "text-game-error",
            )}
          >
            {allFilled && localResult !== null
              ? Number.isInteger(localResult)
                ? localResult
                : localResult.toFixed(1)
              : "?"}
          </motion.span>
        )}
        {allFilled && isCorrect && (
          <motion.span
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-2xl"
          >
            ✓
          </motion.span>
        )}
      </div>
    </fieldset>
  );
}

function ActionButtons() {
  const stateOperators = useMathStore((s) => s.state.operators);
  const localOperators = useMathStore((s) => s.localOperators);
  const isComplete = useMathStore((s) => s.isComplete);
  const action = useAction<MathAction>();

  const operators = localOperators.length > 0 ? localOperators : stateOperators;
  const allFilled = operators.length > 0 && operators.every((op) => op !== null);
  const canSubmit = allFilled && !isComplete;

  if (isComplete) return null;

  return (
    <div className="flex gap-3">
      <Button
        size="lg"
        className="rounded-full px-8"
        onClick={() => action("submit")}
        disabled={!canSubmit}
      >
        Submit Answer
      </Button>
      <Button
        size="lg"
        variant="secondary"
        className="rounded-full px-6"
        onClick={() => action("give_up")}
      >
        Give Up
      </Button>
    </div>
  );
}

function AttemptsDisplay() {
  const attempts = useMathStore((s) => s.state.attempts);

  if (attempts === 0) return null;

  return (
    <div className="text-sm text-game-text-muted">
      Attempts: <span className="font-semibold text-game-text">{attempts}</span>
    </div>
  );
}

function ResultBanner() {
  const solved = useMathStore((s) => s.state.solved);
  const gaveUp = useMathStore((s) => s.state.gaveUp);
  const solution = useMathStore((s) => s.state.solution);
  const numbers = useMathStore((s) => s.state.numbers);

  if (solved) {
    return (
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="bg-game-success text-game-contrast text-center py-4 px-6 rounded-xl font-bold text-xl"
      >
        🎉 You made 67!
      </motion.div>
    );
  }

  if (gaveUp && solution) {
    // Build the solution string
    const parts: string[] = [];
    for (let i = 0; i < numbers.length; i++) {
      parts.push(String(numbers[i]));
      if (i < solution.length) {
        parts.push(solution[i]);
      }
    }
    const solutionStr = parts.join(" ");

    return (
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="bg-game-secondary text-game-text text-center py-4 px-6 rounded-xl"
      >
        <div className="text-sm text-game-text-muted mb-1">The answer was:</div>
        <div className="font-bold text-xl">{solutionStr} = 67</div>
      </motion.div>
    );
  }

  return null;
}

function HardModeToggle() {
  const hardMode = useMathStore((s) => s.hardMode);
  const toggleHardMode = useMathStore((s) => s.toggleHardMode);
  const isComplete = useMathStore((s) => s.isComplete);

  return (
    <button
      type="button"
      onClick={toggleHardMode}
      disabled={isComplete}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all",
        hardMode
          ? "bg-game-primary text-game-contrast"
          : "bg-game-interactive text-game-text-muted",
        isComplete && "opacity-50 cursor-default",
      )}
    >
      <span>Hard Mode</span>
      <span
        className={cn(
          "w-4 h-4 rounded-full border-2 flex items-center justify-center",
          hardMode ? "border-game-contrast" : "border-game-text-muted",
        )}
      >
        {hardMode && <span className="w-2 h-2 rounded-full bg-game-contrast" />}
      </span>
    </button>
  );
}

function HintText() {
  const isComplete = useMathStore((s) => s.isComplete);
  const hardMode = useMathStore((s) => s.hardMode);

  if (isComplete) return null;

  return (
    <div className="text-xs text-game-text-muted text-center px-4">
      Tap operators to cycle: + → - → × → ÷
      <br />
      Evaluated top-to-bottom (no order of operations)
      {hardMode && (
        <>
          <br />
          <span className="text-game-primary font-medium">Hard mode: no hints!</span>
        </>
      )}
    </div>
  );
}

export function MathClient() {
  const { state, viewerId, isComplete } = useGameState<MathClientState>();
  const sync = useMathStore((s) => s.sync);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<MathTimer />}>
      <div className="flex flex-col h-full">
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-4">
          <VerticalEquation />

          <AttemptsDisplay />

          <AnimatePresence>{isComplete && <ResultBanner />}</AnimatePresence>

          {!isComplete && <HintText />}
        </div>

        <div className="shrink-0 py-6 flex flex-col items-center gap-3">
          {!isComplete && <HardModeToggle />}
          <ActionButtons />
        </div>
      </div>
    </GameShell>
  );
}

export default MathClient;
