import {
  cn,
  GameShell,
  Timer,
  useAction,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { motion } from "framer-motion";
import React from "react";
import type { BakersBoxAction, BakersBoxClientState, Coord } from "../state";
import { useBakersBoxStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-grid", hint: "Drag across cells to select a rectangular box of donuts." },
  { id: "tutorial-sum", hint: "Your selection must add up to exactly 12 to ship the box." },
  { id: "tutorial-score", hint: "Ship as many boxes as possible before time runs out!" },
];

function Score() {
  const score = useBakersBoxStore((s) => s.state.score);
  const boxesShipped = useBakersBoxStore((s) => s.state.boxesShipped);

  return (
    <div id="tutorial-score" className="flex items-center gap-3">
      <span className="text-sm opacity-80">📦 {boxesShipped}</span>
      <span className="font-bold text-lg">{score} pts</span>
    </div>
  );
}

function HeaderContent() {
  const timerStartedAt = useBakersBoxStore((s) => s.state.timerStartedAt);
  const timerDurationSeconds = useBakersBoxStore((s) => s.state.timerDurationSeconds);
  const action = useAction<BakersBoxAction>();
  const onComplete = React.useCallback(() => action("endGame"), [action]);
  const elapsed = React.useMemo(
    () => (timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0),
    [timerStartedAt],
  );

  return (
    <div className="flex items-center justify-between w-full px-2 text-game-text-on-primary">
      <Timer
        elapsed={elapsed}
        direction="down"
        limit={timerDurationSeconds}
        onComplete={onComplete}
        className="text-lg font-bold"
      />
      <Score />
    </div>
  );
}

interface CellProps {
  x: number;
  y: number;
  value: number | null;
}

function Cell({ x, y, value }: CellProps) {
  const drag = useBakersBoxStore((s) => s.drag);
  const selection = useBakersBoxStore((s) => s.selection);
  const getActiveCells = useBakersBoxStore((s) => s.getActiveCells);
  const getActiveSum = useBakersBoxStore((s) => s.getActiveSum);
  const isComplete = useBakersBoxStore((s) => s.isComplete);
  const [isFlipping, setIsFlipping] = React.useState(false);
  const [showEmpty, setShowEmpty] = React.useState(false);
  const [flipAsSuccess, setFlipAsSuccess] = React.useState(false);
  const prevValueRef = React.useRef(value);

  // Flip animation when a cell transitions from filled to shipped
  React.useEffect(() => {
    if (prevValueRef.current !== null && value === null) {
      setFlipAsSuccess(true);
      setIsFlipping(true);
      const timer = setTimeout(() => {
        setShowEmpty(true);
        setIsFlipping(false);
      }, 300);
      return () => clearTimeout(timer);
    }
    prevValueRef.current = value;
  }, [value]);

  const activeCells = getActiveCells();
  const activeSum = getActiveSum();
  const isInSelection = activeCells.some((c) => c.x === x && c.y === y);
  const isDragStart =
    (drag?.start.x === x && drag?.start.y === y) ||
    (selection?.start.x === x && selection?.start.y === y);
  const isValidSum = activeSum === 12;

  if (showEmpty || (value === null && !isFlipping)) {
    return <div className="bakers-cell bakers-cell-empty" />;
  }

  const displayValue = prevValueRef.current ?? value;

  const bgClass = (() => {
    if (isFlipping && flipAsSuccess) {
      return "bakers-cell-success";
    }
    if (isDragStart) {
      return "bakers-cell-start";
    }
    if (isInSelection && !isDragStart) {
      return isValidSum ? "bakers-cell-valid" : "bakers-cell-invalid";
    }
    return "bg-game-secondary";
  })();

  return (
    <motion.div
      className={cn(
        "bakers-cell flex items-center justify-center transition-colors relative",
        bgClass,
        isComplete && "pointer-events-none",
      )}
      animate={{
        rotateY: isFlipping ? 90 : 0,
        scale: isFlipping ? 0.9 : 1,
      }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      style={{ transformStyle: "preserve-3d" }}
    >
      <span className="cell-value text-xl font-bold select-none" data-value={displayValue}>
        {displayValue}
      </span>
    </motion.div>
  );
}

/**
 * Drag-selection grid using pointer events.
 * onPointerDown starts selection, onPointerMove extends it,
 * onPointerUp finalizes and dispatches the action if sum === 12.
 */
function Grid() {
  const grid = useBakersBoxStore((s) => s.state.grid);
  const isComplete = useBakersBoxStore((s) => s.isComplete);
  const startDrag = useBakersBoxStore((s) => s.startDrag);
  const updateDrag = useBakersBoxStore((s) => s.updateDrag);
  const endDrag = useBakersBoxStore((s) => s.endDrag);
  const clearSelection = useBakersBoxStore((s) => s.clearSelection);
  const action = useAction<BakersBoxAction>();
  const gridRef = React.useRef<HTMLDivElement>(null);

  const gridWidth = grid[0]?.length ?? 0;
  const gridHeight = grid.length;

  const getCellFromPointer = React.useCallback(
    (clientX: number, clientY: number): Coord | null => {
      if (!gridRef.current) return null;
      const rect = gridRef.current.getBoundingClientRect();
      const x = Math.floor(((clientX - rect.left) / rect.width) * gridWidth);
      const y = Math.floor(((clientY - rect.top) / rect.height) * gridHeight);
      if (x < 0 || x >= gridWidth || y < 0 || y >= gridHeight) return null;
      return { x, y };
    },
    [gridWidth, gridHeight],
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isComplete) return;
    const coord = getCellFromPointer(e.clientX, e.clientY);
    if (coord) {
      startDrag(coord);
      gridRef.current!.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (isComplete) return;
    const coord = getCellFromPointer(e.clientX, e.clientY);
    if (coord) {
      updateDrag(coord);
    }
  };

  const handlePointerUp = () => {
    if (isComplete) return;
    const result = endDrag();
    if (result && result.sum === 12) {
      void action("shipBox", {
        startX: result.startX,
        startY: result.startY,
        endX: result.endX,
        endY: result.endY,
      });
    }
  };

  return (
    <div id="tutorial-grid" className="bakers-grid-container w-full max-w-sm mx-auto">
      <div
        ref={gridRef}
        className="bakers-grid touch-none select-none"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${gridWidth}, 1fr)`,
          gridTemplateRows: `repeat(${gridHeight}, 1fr)`,
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={clearSelection}
      >
        {grid.map((row, y) =>
          row.map((value, x) => <Cell key={`${x}-${y}`} x={x} y={y} value={value} />),
        )}
      </div>
    </div>
  );
}

function SelectionHint() {
  const isComplete = useBakersBoxStore((s) => s.isComplete);
  const drag = useBakersBoxStore((s) => s.drag);
  const selection = useBakersBoxStore((s) => s.selection);
  const getActiveSum = useBakersBoxStore((s) => s.getActiveSum);
  const getActiveCells = useBakersBoxStore((s) => s.getActiveCells);

  if (isComplete) {
    return (
      <div className="text-center py-2">
        <span className="text-game-text font-semibold">Time's up! 🎉</span>
      </div>
    );
  }

  if (!drag && !selection) {
    return (
      <div id="tutorial-sum" className="text-center py-2">
        <span className="text-game-text-muted text-sm">Drag to select donuts for a box of 12</span>
      </div>
    );
  }

  const sum = getActiveSum();
  const cells = getActiveCells();
  const isValid = sum === 12;

  return (
    <div id="tutorial-sum" className="text-center py-2">
      <span className={cn("text-sm", isValid ? "text-game-success" : "text-game-text-muted")}>
        Sum: {sum} {cells.length > 0 && (isValid ? "✓" : "(need 12)")}
      </span>
    </div>
  );
}

export function BakersBoxClient() {
  const { state, viewerId, isComplete } = useGameState<BakersBoxClientState>();
  const sync = useBakersBoxStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col items-center justify-center h-full py-4 px-2 gap-4">
        <SelectionHint />
        <Grid />
      </div>
    </GameShell>
  );
}

export default BakersBoxClient;
