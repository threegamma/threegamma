import type { DragEndEvent, PlayerDisplay } from "@fifth-door/loom-client";
import {
  AvatarBar,
  Button,
  DragAndDropProvider,
  FitRow,
  GameShell,
  Icon,
  useAction,
  useActions,
  useAllActions,
  useDraggable,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import swordIcon from "@iconify-icons/game-icons/broadsword";
import React from "react";
import type {
  ConfirmSetupAction,
  EndTurnAction,
  GameOverAction,
  PickUnitAction,
  PlaceUnitAction,
  TacticsArenaAction,
  TacticsClientState,
  Unit,
} from "../state";
import { BattlefieldGrid } from "./BattlefieldGrid";
import { UNIT_ICONS } from "./data";
import { useTacticsArenaStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-units", hint: "Drag units onto your side of the grid to place them." },
  { id: "tutorial-grid", hint: "Move units and attack enemies. Eliminate all opponents to win!" },
  {
    id: "tutorial-actions",
    hint: "Each unit can move and attack once per turn. End turn when done.",
  },
];

function DraggableUnit({ unit }: { unit: Unit }) {
  const { ref } = useDraggable({ id: unit.id });

  return (
    <div
      ref={ref}
      className="flex items-center justify-center w-10 h-10 rounded-lg bg-game-background border-2 border-game-border shadow-sm cursor-grab active:cursor-grabbing"
    >
      <Icon icon={UNIT_ICONS[unit.type]} className="w-5 h-5" />
    </div>
  );
}

function SetupUnitSelector() {
  const action = useAction<PickUnitAction>();
  const pickUnitActions = useActions<PickUnitAction>("pick_unit");
  const unplacedUnits = useTacticsArenaStore((s) => s.displayState.unplacedUnits);
  const selectedUnitId = useTacticsArenaStore((s) => s.displayState.selectedUnitId);

  const selectableUnitIds = new Set(pickUnitActions.map((a) => a.data));

  if (selectableUnitIds.size === 0) return null;

  const selectableUnits = unplacedUnits.filter((u) => selectableUnitIds.has(u.id));

  return (
    <div id="tutorial-units">
      <FitRow gap={6} style={{ marginBottom: 6 }}>
        {selectableUnits.map((unit) => (
          <div
            key={unit.id}
            onClick={() => action("pick_unit", unit.id)}
            className={`rounded-lg border-2 transition-colors ${
              selectedUnitId === unit.id
                ? "border-game-accent ring-2 ring-game-highlight"
                : "border-game-border"
            }`}
          >
            <DraggableUnit unit={unit} />
          </div>
        ))}
      </FitRow>
    </div>
  );
}

function ReadyButton() {
  const action = useAction<ConfirmSetupAction>();
  const confirmSetupActions = useActions<ConfirmSetupAction>("confirm_setup");

  if (confirmSetupActions.length === 0) return null;

  return (
    <div className="mb-1">
      <Button onClick={() => action("confirm_setup")}>Ready to Battle!</Button>
    </div>
  );
}

function EndTurnButton() {
  const action = useAction<EndTurnAction>();
  const endTurnActions = useActions<EndTurnAction>("end_turn");

  if (endTurnActions.length === 0) return null;

  return (
    <div className="mb-1">
      <Button onClick={() => action("end_turn")}>End Turn</Button>
    </div>
  );
}

function FinishButton() {
  const action = useAction<GameOverAction>();
  const gameOverActions = useActions<GameOverAction>("game_over");

  if (gameOverActions.length === 0) return null;

  return (
    <div className="mb-1">
      <Button onClick={() => action("game_over")}>Finish</Button>
    </div>
  );
}

function PlayerArea() {
  const allActions = useAllActions<TacticsArenaAction>();
  const state = useTacticsArenaStore((s) => s.displayState);
  const viewerIdNum = useTacticsArenaStore((s) => s.viewerId);
  const { phase, setupComplete, selectedUnitId } = state;

  const hasSetupActions = allActions.some((a) => a.name === "pick_unit" || a.name === "place_unit");
  const hasBattleActions = allActions.some(
    (a) => a.name === "move_unit" || a.name === "attack_unit",
  );
  const isWaitingForOpponent = phase === "setup" && setupComplete.includes(viewerIdNum);

  return (
    <div id="tutorial-actions" className="flex flex-col items-center gap-2">
      {isWaitingForOpponent && (
        <p className="text-sm text-game-text-muted">Waiting for opponent to finish setup...</p>
      )}

      {hasSetupActions && state.unplacedUnits.length > 0 && (
        <p className="text-xs text-game-text-muted">Drag onto grid or tap to select</p>
      )}

      {selectedUnitId && hasBattleActions && (
        <p className="text-xs text-game-text-muted">Tap a cell to move or attack, or End Turn</p>
      )}

      <SetupUnitSelector />
      <ReadyButton />
      <EndTurnButton />
      <FinishButton />
    </div>
  );
}

function PlayArea() {
  return (
    <div className="flex flex-col items-center min-h-full py-4 gap-4">
      <div id="tutorial-grid" className="flex-1 min-h-0 w-full flex items-center justify-center">
        <BattlefieldGrid />
      </div>
    </div>
  );
}

function HeaderContent() {
  const state = useTacticsArenaStore((s) => s.displayState);
  const { phase, turn, winnerId, players } = state;

  return (
    <div className="flex items-center gap-5">
      <span className="text-sm font-medium">Turn {turn}</span>
      {phase === "results" ? (
        <span className="text-sm font-medium">
          {players.find((p) => p.id === winnerId)?.username ?? "Unknown"} Wins!
        </span>
      ) : phase === "setup" ? (
        <span className="text-sm">Setup Phase</span>
      ) : (
        <span className="text-sm">Battle Phase</span>
      )}
    </div>
  );
}

export function TacticsArenaClient() {
  const { state, viewerId, isComplete, actionMeta } = useGameState<TacticsClientState>();
  const sync = useTacticsArenaStore((s) => s.sync);
  const action = useAction<PlaceUnitAction>();
  const placeUnitActions = useActions<PlaceUnitAction>("place_unit");
  const placeUnit = useTacticsArenaStore((s) => s.placeUnit);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete, actionMeta);
  }, [state, viewerId, isComplete, actionMeta, sync]);

  const players = useTacticsArenaStore((s) => s.displayState.players);
  const currentPlayerId = useTacticsArenaStore((s) => s.displayState.currentPlayerId);
  const units = useTacticsArenaStore((s) => s.displayState.units);
  const phase = useTacticsArenaStore((s) => s.displayState.phase);
  const setupComplete = useTacticsArenaStore((s) => s.displayState.setupComplete);

  const inSetup = phase === "setup" && !setupComplete.includes(viewerId);

  const handleDragEnd = React.useCallback(
    async (event: DragEndEvent) => {
      if (event.canceled) return;
      const { source, target } = event.operation;
      if (!source || !target) return;

      const unitId = String(source.id);
      const cellId = String(target.id);

      const isValidPlacement = placeUnitActions.some(
        (a) => a.data.pieceId === unitId && a.data.targetId === cellId,
      );
      if (!isValidPlacement) return;

      placeUnit(unitId, cellId);
      await action("place_unit", { targetId: cellId, pieceId: unitId });
    },
    [placeUnitActions, placeUnit, action],
  );

  const displayPlayers: PlayerDisplay[] = players.map((p) => {
    const aliveCount = units.filter(
      (u) => u.ownerId === p.id && u.hp > 0 && u.cellId !== null,
    ).length;
    return {
      playerId: p.id,
      username: p.username,
      active: phase === "setup" ? !setupComplete.includes(p.id) : currentPlayerId === p.id,
      primaryStat: { label: "Units", value: aliveCount, icon: swordIcon },
    };
  });

  const gameShell = (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col h-full">
        <AvatarBar players={displayPlayers} />
        <div className="flex-1 min-h-0 overflow-hidden">
          <PlayArea />
        </div>
        <div className="shrink-0 px-3 pb-3">
          <PlayerArea />
        </div>
      </div>
    </GameShell>
  );

  if (inSetup) {
    return <DragAndDropProvider onDragEnd={handleDragEnd}>{gameShell}</DragAndDropProvider>;
  }

  return gameShell;
}

export default TacticsArenaClient;
