import { Icon, useAction, useActions, useDroppable } from "@fifth-door/loom-client";
import rockIcon from "@iconify-icons/game-icons/rock";
import { motion } from "framer-motion";
import React from "react";
import type {
  AttackUnitAction,
  BattleCell,
  MoveUnitAction,
  PlaceUnitAction,
  SelectUnitAction,
  TacticsArenaAction,
  Unit,
} from "../state";
import { TERRAIN_ICONS, UNIT_ICONS } from "./data";
import { useTacticsArenaStore } from "./store";

function getUnitAtCell(units: Unit[], cellId: string): Unit | undefined {
  return units.find((u) => u.cellId === cellId);
}

function getCellAt(
  grid: BattleCell[],
  gridSize: number,
  row: number,
  col: number,
): BattleCell | undefined {
  if (row < 0 || row >= gridSize || col < 0 || col >= gridSize) return undefined;
  return grid.find((c) => c.row === row && c.col === col);
}

/**
 * BFS shortest path on grid. Orthogonal only. Plain terrain, empty cells or destination.
 * Matches server logic (getMovementCost, getValidMoves).
 */
function findShortestPath(
  grid: BattleCell[],
  gridSize: number,
  fromCellId: string,
  toCellId: string,
): string[] | null {
  if (fromCellId === toCellId) return [fromCellId];

  const from = grid.find((c) => c.id === fromCellId);
  const to = grid.find((c) => c.id === toCellId);
  if (!from || !to) return null;

  const queue: string[] = [fromCellId];
  const visited = new Set<string>([fromCellId]);
  const parent = new Map<string, string>();
  const deltas: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    const current = grid.find((c) => c.id === currentId);
    if (!current) continue;
    if (currentId === toCellId) break;

    for (const [dr, dc] of deltas) {
      const neighbor = getCellAt(grid, gridSize, current.row + dr, current.col + dc);
      if (!neighbor) continue;
      if (visited.has(neighbor.id)) continue;
      if (neighbor.terrain !== "plain" || neighbor.unitId !== null) continue;

      visited.add(neighbor.id);
      parent.set(neighbor.id, currentId);
      queue.push(neighbor.id);
    }
  }

  if (!visited.has(toCellId)) return null;

  const path: string[] = [];
  let current = toCellId;
  path.push(current);
  while (current !== fromCellId) {
    const prev = parent.get(current);
    if (!prev) return null;
    current = prev;
    path.push(current);
  }
  path.reverse();
  return path;
}

interface GridCellProps {
  cell: BattleCell;
  bgColor: string;
  dividerClasses: string;
  isClickable: boolean;
  isSetupDropTarget: boolean;
  isAttackTarget: boolean;
  onCellClick: (cell: BattleCell) => void;
}

function GridCell({
  cell,
  bgColor,
  dividerClasses,
  isClickable,
  isSetupDropTarget,
  isAttackTarget,
  onCellClick,
}: GridCellProps) {
  const { ref: droppableRef, isDropTarget } = useDroppable({
    id: cell.id,
    disabled: !isSetupDropTarget,
  });

  return (
    <div
      ref={droppableRef}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={() => isClickable && onCellClick(cell)}
      onKeyDown={(e) => {
        if (isClickable && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onCellClick(cell);
        }
      }}
      className={`min-w-0 relative flex items-center justify-center ${dividerClasses} ${bgColor} ${isDropTarget ? "ring-4 ring-game-accent" : ""} ${isAttackTarget ? "animate-shake" : ""} ${isClickable ? "cursor-pointer hover:opacity-90" : ""}`}
    >
      {cell.terrain !== "plain" ? (
        <Icon icon={TERRAIN_ICONS[cell.terrain] ?? rockIcon} className="w-5 h-5 opacity-70" />
      ) : null}
    </div>
  );
}

interface UnitOverlayCellProps {
  unit: Unit | undefined;
  viewerId: number;
  offsetX: number;
  offsetY: number;
  pathKeyframes?: { x: number[]; y: number[] };
}

function UnitOverlayCell({
  unit,
  viewerId,
  offsetX,
  offsetY,
  pathKeyframes,
}: UnitOverlayCellProps) {
  if (!unit) return <div className="min-w-0" />;

  const unitCardBorder = unit.ownerId === viewerId ? "border-game-ally" : "border-game-enemy";

  const hasMovement =
    pathKeyframes !== undefined
      ? pathKeyframes.x.some((v) => v !== 0) || pathKeyframes.y.some((v) => v !== 0)
      : offsetX !== 0 || offsetY !== 0;

  const content = (
    <div
      className={`flex flex-col items-center justify-center w-full h-full min-h-0 rounded-lg bg-game-background border-2 shadow-sm ${unitCardBorder}`}
    >
      <Icon icon={UNIT_ICONS[unit.type]} className="w-5 h-5 shrink-0" />
      <span className="text-[10px] font-bold leading-tight">{Math.max(0, unit.hp)}</span>
    </div>
  );

  if (hasMovement) {
    if (pathKeyframes && pathKeyframes.x.length > 1) {
      const count = pathKeyframes.x.length;
      const times: number[] = Array.from({ length: count }, (_, i) =>
        count === 1 ? 1 : i / (count - 1),
      );
      const duration = Math.min(0.7, Math.max(0.2, (count - 1) * 0.12));

      return (
        <motion.div
          className="flex flex-col items-center justify-center w-full h-full min-w-0 p-0.5"
          initial={{ x: pathKeyframes.x[0], y: pathKeyframes.y[0] }}
          animate={{ x: pathKeyframes.x, y: pathKeyframes.y }}
          transition={{ duration, ease: "linear", times }}
        >
          {content}
        </motion.div>
      );
    }

    // Fallback: move one axis first, then the other.
    const xFirst = Math.abs(offsetX) >= Math.abs(offsetY);
    const times: number[] = [0, 0.5, 1];
    const animateProps = xFirst
      ? { x: [offsetX, 0, 0], y: [offsetY, offsetY, 0] }
      : { x: [offsetX, offsetX, 0], y: [offsetY, 0, 0] };

    return (
      <motion.div
        className="flex flex-col items-center justify-center w-full h-full min-w-0 p-0.5"
        initial={{ x: offsetX, y: offsetY }}
        animate={animateProps}
        transition={{ duration: 0.4, ease: "easeInOut", times }}
      >
        {content}
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center w-full h-full min-w-0 p-0.5">
      {content}
    </div>
  );
}

export function BattlefieldGrid() {
  const displayState = useTacticsArenaStore((s) => s.displayState);
  const currentQueueEntry = useTacticsArenaStore((s) => s.currentQueueEntry);
  const isAnimating = useTacticsArenaStore((s) => s.isAnimating);
  const onAnimationComplete = useTacticsArenaStore((s) => s.onAnimationComplete);
  const placeUnit = useTacticsArenaStore((s) => s.placeUnit);
  const selectUnit = useTacticsArenaStore((s) => s.selectUnit);
  const attackUnit = useTacticsArenaStore((s) => s.attackUnit);
  const action = useAction<TacticsArenaAction>();
  const placeUnitActions = useActions<PlaceUnitAction>("place_unit");
  const moveUnitActions = useActions<MoveUnitAction>("move_unit");
  const attackUnitActions = useActions<AttackUnitAction>("attack_unit");
  const selectUnitActions = useActions<SelectUnitAction>("select_unit");
  const gridRef = React.useRef<HTMLDivElement>(null);
  const [cellSizePx, setCellSizePx] = React.useState(0);

  const state = isAnimating && currentQueueEntry ? currentQueueEntry.state : displayState;

  const { phase, grid, gridSize, units, currentPlayerId, selectedUnitId, playerIndex } = state;

  const viewerIdNum = useTacticsArenaStore((s) => s.viewerId);
  const isMyTurn = currentPlayerId === viewerIdNum;

  // Derive valid cell IDs from available actions
  const setupCellIds = placeUnitActions.map((a) => a.data.targetId);
  const validMoveCellIds = moveUnitActions.map((a) => a.data.targetId);
  const validAttackCellIds = attackUnitActions.map((a) => a.data.targetId);
  const selectableUnitIds = new Set(selectUnitActions.map((a) => a.data.targetId));

  const handleCellClick = (cell: BattleCell) => {
    const unit = getUnitAtCell(units, cell.id);

    if (phase === "setup") {
      if (setupCellIds.includes(cell.id) && selectedUnitId) {
        placeUnit(selectedUnitId, cell.id);
        void action("place_unit", { targetId: cell.id, pieceId: selectedUnitId });
      }
      return;
    }

    if (!isMyTurn) return;

    if (unit && selectableUnitIds.has(unit.id)) {
      selectUnit(unit.id);
      void action("select_unit", { targetId: unit.id });
    } else if (validMoveCellIds.includes(cell.id) && selectedUnitId) {
      void action("move_unit", { targetId: cell.id });
    } else if (validAttackCellIds.includes(cell.id) && selectedUnitId) {
      attackUnit(selectedUnitId, cell.id);
      void action("attack_unit", { targetId: cell.id });
    }
  };

  const cellsWithDisplay = grid.map((cell) => {
    const unit = getUnitAtCell(units, cell.id);
    const displayRow = playerIndex === 1 ? gridSize - 1 - cell.row : cell.row;
    const displayCol = playerIndex === 1 ? gridSize - 1 - cell.col : cell.col;

    let bgColor = "bg-game-cell";
    if (cell.terrain === "water") bgColor = "bg-game-cell-water";
    else if (cell.terrain === "blocked") bgColor = "bg-game-cell-blocked";

    if (setupCellIds.includes(cell.id)) bgColor = "bg-game-success";
    else if (validMoveCellIds.includes(cell.id)) bgColor = "bg-game-interactive";
    else if (validAttackCellIds.includes(cell.id)) bgColor = "bg-game-error";
    else if (selectedUnitId && unit?.id === selectedUnitId) bgColor = "bg-game-interactive-active";

    if (phase === "setup" && cell.terrain === "plain") {
      const isPlayerZone = playerIndex === 0 ? cell.row >= gridSize - 2 : cell.row <= 1;
      const isOpponentZone = playerIndex === 0 ? cell.row <= 1 : cell.row >= gridSize - 2;
      if (isPlayerZone && !setupCellIds.includes(cell.id)) bgColor = "bg-game-ally-light";
      else if (isOpponentZone) bgColor = "bg-game-enemy-light";
    }

    const isClickable: boolean =
      (phase === "setup" && setupCellIds.includes(cell.id) && !!selectedUnitId) ||
      (phase === "battle" &&
        isMyTurn &&
        ((unit && selectableUnitIds.has(unit.id)) ||
          validMoveCellIds.includes(cell.id) ||
          validAttackCellIds.includes(cell.id)));

    const isSetupDropTarget = phase === "setup" && setupCellIds.includes(cell.id);
    const isAttackTarget =
      isAnimating &&
      !!currentQueueEntry?.actionMeta &&
      currentQueueEntry.actionMeta.actionName === "attack_unit" &&
      currentQueueEntry.actionMeta.params?.targetId === cell.id;

    const isLastCol = displayCol === gridSize - 1;
    const isLastRow = displayRow === gridSize - 1;
    const dividerClasses = [
      "border-game-grid-line",
      !isLastCol && "border-r",
      !isLastRow && "border-b",
    ]
      .filter(Boolean)
      .join(" ");

    let offsetX = 0;
    let offsetY = 0;
    let pathKeyframes: { x: number[]; y: number[] } | undefined;

    if (isAnimating && unit && cellSizePx > 0) {
      const prevUnit = displayState.units.find((u) => u.id === unit.id);
      if (prevUnit?.cellId && prevUnit.cellId !== cell.id) {
        const path = findShortestPath(displayState.grid, gridSize, prevUnit.cellId, cell.id);
        if (path && path.length > 1) {
          pathKeyframes = {
            x: path.map((cellId) => {
              const c = displayState.grid.find((g) => g.id === cellId);
              if (!c) return 0;
              const col = playerIndex === 1 ? gridSize - 1 - c.col : c.col;
              return (col - displayCol) * cellSizePx;
            }),
            y: path.map((cellId) => {
              const c = displayState.grid.find((g) => g.id === cellId);
              if (!c) return 0;
              const row = playerIndex === 1 ? gridSize - 1 - c.row : c.row;
              return (row - displayRow) * cellSizePx;
            }),
          };
        }
        const fromCell = grid.find((c) => c.id === prevUnit.cellId);
        if (fromCell) {
          const fromDisplayRow = playerIndex === 1 ? gridSize - 1 - fromCell.row : fromCell.row;
          const fromDisplayCol = playerIndex === 1 ? gridSize - 1 - fromCell.col : fromCell.col;
          offsetX = (fromDisplayCol - displayCol) * cellSizePx;
          offsetY = (fromDisplayRow - displayRow) * cellSizePx;
        }
      }
    }

    return {
      cell,
      unit,
      displayRow,
      displayCol,
      offsetX,
      offsetY,
      pathKeyframes,
      bgColor,
      dividerClasses,
      isClickable,
      isSetupDropTarget,
      isAttackTarget,
    };
  });

  cellsWithDisplay.sort((a, b) => a.displayRow - b.displayRow || a.displayCol - b.displayCol);

  React.useEffect(() => {
    if (!isAnimating || !currentQueueEntry) return;
    const fallback = setTimeout(() => onAnimationComplete(), 800);
    return () => clearTimeout(fallback);
  }, [isAnimating, currentQueueEntry, onAnimationComplete]);

  React.useEffect(() => {
    const el = gridRef.current;
    if (!el) return;

    const update = () => {
      const width = el.getBoundingClientRect().width;
      setCellSizePx(width > 0 ? width / gridSize : 0);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [gridSize]);

  const gridStyle = {
    width: "min(100%, 100%)",
    aspectRatio: "1",
    gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
    gridTemplateRows: `repeat(${gridSize}, 1fr)`,
  };

  return (
    <div ref={gridRef} className="relative w-full" style={{ aspectRatio: "1" }}>
      {/* Base layer: grid cells (terrain, click targets, drop targets) */}
      <div className="grid" style={gridStyle}>
        {cellsWithDisplay.map(
          ({ cell, bgColor, dividerClasses, isClickable, isSetupDropTarget, isAttackTarget }) => (
            <GridCell
              key={cell.id}
              cell={cell}
              bgColor={bgColor}
              dividerClasses={dividerClasses}
              isClickable={isClickable}
              isSetupDropTarget={isSetupDropTarget}
              isAttackTarget={isAttackTarget}
              onCellClick={handleCellClick}
            />
          ),
        )}
      </div>
      {/* Overlay: units always above cells */}
      <div className="pointer-events-none absolute inset-0 grid" style={gridStyle}>
        {cellsWithDisplay.map(({ cell, unit, offsetX, offsetY, pathKeyframes }) => (
          <UnitOverlayCell
            key={`${cell.id}-${unit?.id ?? "empty"}`}
            unit={unit}
            viewerId={viewerIdNum}
            offsetX={offsetX}
            offsetY={offsetY}
            pathKeyframes={pathKeyframes}
          />
        ))}
      </div>
    </div>
  );
}
