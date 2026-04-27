import type { PlayerDisplay } from "@fifth-door/loom-client";
import {
  AvatarBar,
  cn,
  GameShell,
  useAction,
  useActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import circleIcon from "@iconify-icons/mdi/circle";
import { motion } from "framer-motion";
import { useEffect, useMemo } from "react";
import { BOARD_SIZE, type OthelloAction, type OthelloClientState } from "../state";
import { useOthelloStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-board",
    hint: "Tap a highlighted cell to place your piece and flip sandwiched opponent pieces.",
  },
  {
    id: "tutorial-board",
    hint: "The player with the most pieces when no more moves can be made wins!",
  },
];

export default function OthelloClient() {
  const { state, viewerId, isComplete } = useGameState<OthelloClientState>();
  const sync = useOthelloStore((s) => s.sync);

  useTutorialHints(TUTORIAL_HINTS);

  useEffect(() => {
    if (state) sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  if (!state) return null;

  const playerIndex = state.players.findIndex((p) => p.playerId === viewerId);

  const displayPlayers: PlayerDisplay[] = state.players.map((p, i) => ({
    playerId: p.playerId,
    username: p.username,
    active: i === state.currentPlayerIndex,
    primaryStat: {
      label: "Pieces",
      value: state.scores[i],
      icon: circleIcon,
      iconClassName: i === 0 ? "text-game-piece-black" : "text-game-piece-white",
    },
  }));

  return (
    <GameShell>
      <AvatarBar players={displayPlayers} />
      <Board playerIndex={playerIndex} />
    </GameShell>
  );
}

function Board({ playerIndex }: { playerIndex: number }) {
  const state = useOthelloStore((s) => s.state);
  const isComplete = useOthelloStore((s) => s.isComplete);
  const action = useAction<OthelloAction>();
  const placeActions = useActions<OthelloAction>("place");

  const validMoves = useMemo(() => new Set(placeActions.map((a) => a.data)), [placeActions]);

  if (!state) return null;

  const isMyTurn = playerIndex === state.currentPlayerIndex;

  const handlePlace = (cellIndex: number) => {
    if (!validMoves.has(cellIndex)) return;
    void action("place", cellIndex);
  };

  return (
    <div className="min-h-full flex items-center justify-center p-2 w-full">
      <div
        id="tutorial-board"
        className="grid w-full max-w-sm rounded-lg overflow-hidden border-2 border-game-border"
        style={{
          aspectRatio: "1",
          gridTemplateColumns: `repeat(${BOARD_SIZE}, 1fr)`,
          gridTemplateRows: `repeat(${BOARD_SIZE}, 1fr)`,
        }}
      >
        {state.board.map((cell, i) => {
          const isValid = validMoves.has(i);
          const isLastMove = i === state.lastMoveIndex;
          return (
            <Cell
              key={i}
              value={cell}
              isValid={isValid}
              isLastMove={isLastMove}
              onClick={() => handlePlace(i)}
              interactive={isValid && isMyTurn && !isComplete}
            />
          );
        })}
      </div>
    </div>
  );
}

function Cell({
  value,
  isValid,
  isLastMove,
  onClick,
  interactive,
}: {
  value: number | null;
  isValid: boolean;
  isLastMove: boolean;
  onClick: () => void;
  interactive: boolean;
}) {
  return (
    <div
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "relative flex items-center justify-center bg-game-primary border border-game-border/30",
        interactive && "cursor-pointer hover:bg-game-board-hover",
        isLastMove && "ring-2 ring-inset ring-game-interactive",
      )}
    >
      {value !== null && <Piece dark={value === 0} />}
      {isValid && value === null && <ValidMoveDot />}
    </div>
  );
}

function Piece({ dark }: { dark: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={cn(
        "w-[75%] aspect-square rounded-full shadow-md",
        dark ? "bg-game-piece-black" : "bg-game-piece-white border border-game-piece-black/20",
      )}
    />
  );
}

function ValidMoveDot() {
  return <div className="w-[25%] aspect-square rounded-full bg-game-piece-black/20" />;
}
