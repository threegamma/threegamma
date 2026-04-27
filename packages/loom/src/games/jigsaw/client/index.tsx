import type { DragEndEvent, DragStartEvent } from "@fifth-door/loom-client";
import {
  Button,
  cn,
  DragAndDropProvider,
  GameShell,
  Image,
  Modal,
  Timer,
  useAction,
  useDraggable,
  useDroppable,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  GridSize,
  JigsawClientState,
  Piece,
  PuzzleOption,
  StartGameAction,
  SwapAction,
} from "../state";
import { GRID_SIZES } from "../state";
import { useJigsawStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-grid",
    hint: "Drag a piece onto another to swap them. Connected pieces move together!",
  },
  { id: "tutorial-stats", hint: "Solve in as few moves as possible for a better score." },
];

function hasJoin(
  joinedEdges: JigsawClientState["joinedEdges"],
  index: number,
  direction: "right" | "down",
): boolean {
  return joinedEdges.some((e) => e.from === index && e.direction === direction);
}

function PuzzlePiece({
  piece,
  gridIndex,
  gridSize,
  imageUrl,
  joinedEdges,
  isComplete,
}: {
  piece: Piece;
  gridIndex: number;
  gridSize: number;
  imageUrl: string;
  joinedEdges: JigsawClientState["joinedEdges"];
  isComplete: boolean;
}) {
  const draggedGroup = useJigsawStore((s) => s.draggedGroup);
  const isDraggingGroup = draggedGroup?.has(gridIndex) ?? false;

  const { ref: dragRef, isDragSource } = useDraggable({
    id: `piece-${gridIndex}`,
    disabled: isComplete,
    // feedback: "clone" copies the piece to the cursor, keeping the board layout stable during drag
    feedback: "clone",
  });
  const { ref: dropRef, isDropTarget } = useDroppable({
    id: `cell-${gridIndex}`,
    disabled: isComplete,
  });

  const origRow = Math.floor(piece.originalIndex / gridSize);
  const origCol = piece.originalIndex % gridSize;
  const bgPosX = gridSize > 1 ? (origCol / (gridSize - 1)) * 100 : 0;
  const bgPosY = gridSize > 1 ? (origRow / (gridSize - 1)) * 100 : 0;

  const joinRight = hasJoin(joinedEdges, gridIndex, "right");
  const joinDown = hasJoin(joinedEdges, gridIndex, "down");
  const joinLeft = gridIndex % gridSize > 0 && hasJoin(joinedEdges, gridIndex - 1, "right");
  const joinUp = gridIndex >= gridSize && hasJoin(joinedEdges, gridIndex - gridSize, "down");

  return (
    <div
      ref={dropRef}
      className={cn(
        "relative aspect-square overflow-hidden",
        isDropTarget && "ring-2 ring-game-accent ring-inset z-10",
      )}
      style={{
        borderTop: joinUp ? "none" : "2px solid var(--game-border)",
        borderLeft: joinLeft ? "none" : "2px solid var(--game-border)",
        borderRight: joinRight ? "none" : "2px solid var(--game-border)",
        borderBottom: joinDown ? "none" : "2px solid var(--game-border)",
        boxShadow:
          !joinRight && !joinDown && !joinLeft && !joinUp ? "1px 1px 4px rgba(0,0,0,0.15)" : "none",
      }}
    >
      <div
        ref={dragRef}
        className={cn(
          "absolute inset-0",
          !isComplete && "cursor-grab active:cursor-grabbing",
          (isDragSource || isDraggingGroup) && "opacity-40",
        )}
        style={{
          backgroundImage: `url(${imageUrl})`,
          backgroundSize: `${gridSize * 100}%`,
          backgroundPosition: `${bgPosX}% ${bgPosY}%`,
        }}
      />
    </div>
  );
}

function PuzzleGrid() {
  const state = useJigsawStore((s) => s.state);
  const isComplete = useJigsawStore((s) => s.isComplete);

  if (!state) return null;
  const { gridSize, pieces, imageUrl, joinedEdges } = state;

  return (
    <div
      id="tutorial-grid"
      className="grid w-full max-w-sm shrink-0 rounded-lg overflow-hidden shadow-lg bg-game-surface"
      style={{
        aspectRatio: "1",
        gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
        gridTemplateRows: `repeat(${gridSize}, 1fr)`,
      }}
    >
      {Array.from({ length: gridSize * gridSize }, (_, index) => {
        const piece = pieces.find((p) => p.currentIndex === index);
        if (!piece) return <div key={index} className="aspect-square bg-game-disabled" />;
        return (
          <PuzzlePiece
            key={index}
            piece={piece}
            gridIndex={index}
            gridSize={gridSize}
            imageUrl={imageUrl}
            joinedEdges={joinedEdges}
            isComplete={isComplete}
          />
        );
      })}
    </div>
  );
}

function PuzzleThumbnail({ url }: { url: string }) {
  return <Image src={url} borderRadius={8} className="w-full aspect-square" />;
}

function SetupScreen() {
  const state = useJigsawStore((s) => s.state);
  const action = useAction<StartGameAction>();
  const [selectedPuzzle, setSelectedPuzzle] = useState<PuzzleOption | null>(null);
  const [selectedSize, setSelectedSize] = useState<GridSize>(4);
  if (!state) return null;

  const allOptions: PuzzleOption[] = [
    { seed: state.dailySeed, name: "Daily Puzzle" },
    ...state.puzzleOptions,
  ];

  return (
    <div className="flex flex-col items-center gap-6 p-4">
      <h2 className="text-xl font-bold text-game-text">Choose a Puzzle</h2>
      <div className="grid grid-cols-2 gap-3 w-full max-w-xs">
        {allOptions.map((opt) => (
          <button
            type="button"
            key={opt.seed}
            onClick={() => setSelectedPuzzle(opt)}
            className={cn(
              "flex flex-col items-center gap-2 p-2 rounded-xl bg-game-surface transition-shadow",
              selectedPuzzle?.seed === opt.seed
                ? "ring-2 ring-game-interactive"
                : "hover:ring-2 hover:ring-game-border",
            )}
          >
            <PuzzleThumbnail url={state.thumbnailUrls[opt.seed]} />
            <span className="text-sm font-medium text-game-text">{opt.name}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center gap-2">
        <h2 className="text-xl font-bold text-game-text">Difficulty</h2>
        <div className="flex gap-3">
          {GRID_SIZES.map((size) => (
            <Button
              key={size}
              onClick={() => setSelectedSize(size)}
              variant={selectedSize === size ? "default" : "secondary"}
            >
              {size}×{size}
            </Button>
          ))}
        </div>
      </div>

      <Button
        disabled={!selectedPuzzle}
        onClick={() => {
          if (selectedPuzzle) {
            void action("start_game", { ...selectedPuzzle, gridSize: selectedSize });
          }
        }}
      >
        Start Puzzle
      </Button>
    </div>
  );
}

function HeaderContent() {
  const state = useJigsawStore((s) => s.state);

  const elapsed = useMemo(
    () => (state?.timerStartedAt ? Math.floor((Date.now() - state.timerStartedAt) / 1000) : 0),
    [state?.timerStartedAt],
  );

  if (!state?.hasStarted) return null;

  return (
    <div id="tutorial-stats" className="flex items-center gap-4 text-sm">
      <span className="font-medium">{state.moves} moves</span>
      <Timer elapsed={elapsed} direction={state.isSolved ? "frozen" : "up"} />
    </div>
  );
}

function PlayArea() {
  const state = useJigsawStore((s) => s.state);
  const [showSolution, setShowSolution] = useState(false);

  if (!state) return null;

  if (!state.hasStarted) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center w-full">
        <SetupScreen />
      </div>
    );
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center gap-3 p-4 w-full">
      <PuzzleGrid />
      {!state.isSolved && (
        <Button variant="secondary" onClick={() => setShowSolution(true)}>
          Show Solution
        </Button>
      )}
      <Modal open={showSolution} onClose={() => setShowSolution(false)}>
        <Image src={state.imageUrl} borderRadius={8} className="w-full aspect-square" />
      </Modal>
    </div>
  );
}

export default function JigsawClient() {
  const { state, viewerId, isComplete } = useGameState<JigsawClientState>();
  const sync = useJigsawStore((s) => s.sync);
  const setDraggedGroup = useJigsawStore((s) => s.setDraggedGroup);
  const clearDraggedGroup = useJigsawStore((s) => s.clearDraggedGroup);
  const swapAction = useAction<SwapAction>();

  useTutorialHints(TUTORIAL_HINTS);

  useEffect(() => {
    if (state) sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const match = String(event.operation.source?.id).match(/^piece-(\d+)$/);
      if (!match || !state) return;
      const gridIndex = parseInt(match[1], 10);
      const group = state.connectedGroups.find((g) => g.includes(gridIndex));
      if (group) {
        setDraggedGroup(group);
      }
    },
    [state, setDraggedGroup],
  );

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      clearDraggedGroup();
      if (event.canceled) return;
      const { source, target } = event.operation;
      if (!source || !target) return;

      const fromMatch = String(source.id).match(/^piece-(\d+)$/);
      const toMatch = String(target.id).match(/^cell-(\d+)$/);
      if (!fromMatch || !toMatch) return;

      const fromIndex = parseInt(fromMatch[1], 10);
      const toIndex = parseInt(toMatch[1], 10);
      if (fromIndex === toIndex) return;

      await swapAction("swap", { fromIndex, toIndex });
    },
    [swapAction, clearDraggedGroup],
  );

  return (
    <DragAndDropProvider onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <GameShell headerContent={<HeaderContent />}>
        <PlayArea />
      </GameShell>
    </DragAndDropProvider>
  );
}
