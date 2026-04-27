import type { DragEndEvent, FanItem, PlayerDisplay } from "@fifth-door/loom-client";
import {
  Avatar,
  Button,
  Card,
  CardFallback,
  type CardProps,
  CountBadge,
  DragAndDropProvider,
  EmptyCardSlot,
  Fan,
  GameShell,
  Image,
  Toast,
  useAction,
  useActions,
  useAsset,
  useCardFly,
  useDraggable,
  useDroppable,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import React, { useRef } from "react";
import type {
  Crazy8sClientState,
  Crazy8sPlayer,
  DrawCardAction,
  PlayCardAction,
  SelectSuitAction,
} from "../state";
import { useCrazy8sStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-hand",
    hint: "Tap or drag a card to play it. Match the suit or rank of the top card.",
  },
  {
    id: "tutorial-piles",
    hint: "Draw from the deck if you can't play. First to empty their hand wins!",
  },
  { id: "tutorial-suit", hint: "8s are wild! Play them anytime and pick the next suit." },
];

const SUIT_SYMBOLS: Record<string, string> = {
  hearts: "♥",
  diamonds: "♦",
  clubs: "♣",
  spades: "♠",
};

const RED_SUITS = new Set(["hearts", "diamonds"]);

interface Crazy8sCardProps extends Omit<CardProps, "front" | "back"> {
  suit?: string;
  rank?: string;
}

function Crazy8sCard({ suit, rank, ...props }: Crazy8sCardProps) {
  const getAsset = useAsset();
  const frontSrc = suit && rank ? getAsset(`${rank.toLowerCase()}-${suit}`) : undefined;
  const backSrc = getAsset("card-back");

  return (
    <Card
      front={frontSrc ? <Image src={frontSrc} /> : <CardFallback />}
      back={backSrc ? <Image src={backSrc} /> : <CardFallback />}
      {...props}
    />
  );
}

function SuitIcon({ suit }: { suit: string }) {
  const colorClass = RED_SUITS.has(suit) ? "text-game-suit-red" : "text-game-suit-black";
  return <span className={`text-xl ${colorClass}`}>{SUIT_SYMBOLS[suit]}</span>;
}

interface TableSeat {
  angle: number;
  player: Crazy8sPlayer;
  isViewer: boolean;
}

const OPPONENT_SEAT_ORDER = [0, 315, 45, 235, 125];

function getTableSeats(players: Crazy8sPlayer[], viewerId: number): TableSeat[] {
  const viewer = players.find((p) => p.playerId === viewerId);
  const opponents = players.filter((p) => p.playerId !== viewerId);

  const seats: TableSeat[] = [];

  if (viewer) {
    seats.push({ angle: 180, player: viewer, isViewer: true });
  }

  opponents.forEach((player, i) => {
    if (i < OPPONENT_SEAT_ORDER.length) {
      seats.push({ angle: OPPONENT_SEAT_ORDER[i], player, isViewer: false });
    }
  });

  return seats;
}

function makeCardItems(cardCount: number): FanItem[] {
  const count = Math.min(cardCount, 10);
  return Array.from({ length: count }, (_, i) => ({ id: String(i) }));
}

function OpponentFan({ cardCount }: { cardCount: number }) {
  const items = React.useMemo(() => makeCardItems(cardCount), [cardCount]);
  return (
    <Fan
      items={items}
      layout="arc"
      renderItem={() => <Crazy8sCard size="compact" faceDown />}
      spring={false}
      style={{ width: 40 + items.length * 5, height: 50 }}
    />
  );
}

function TableSeatComponent({ seat }: { seat: TableSeat }) {
  const currentPlayer = useCrazy8sStore((s) => s.state.currentPlayer);
  const isActive = seat.player.playerId === currentPlayer;

  const playerData: PlayerDisplay = {
    playerId: seat.player.playerId,
    username: seat.player.username,
    active: isActive,
  };

  const tableRadius = 170;
  const rad = (seat.angle * Math.PI) / 180;
  const x = Math.sin(rad) * tableRadius;
  const y = -Math.cos(rad) * tableRadius;

  const cardRotation = seat.angle + 180;
  const isTopCenter = seat.angle <= 30 || seat.angle >= 330;
  const isUpperSide =
    (seat.angle > 30 && seat.angle <= 60) || (seat.angle < 330 && seat.angle >= 300);

  if (isTopCenter) {
    return (
      <div
        className="absolute flex flex-col items-center"
        style={{
          left: `calc(50% + ${x}px)`,
          top: `calc(50% + ${y}px - 5px)`,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div className="flex flex-col items-center mb-1">
          <Avatar player={playerData} size="sm" />
        </div>
        <div style={{ transform: `rotate(${cardRotation}deg) scale(0.5)` }}>
          <OpponentFan cardCount={seat.player.cardCount} />
        </div>
      </div>
    );
  }

  if (isUpperSide) {
    const avatarOnLeft = seat.angle >= 270;
    return (
      <div
        className={`absolute flex items-center ${avatarOnLeft ? "flex-row-reverse" : "flex-row"}`}
        style={{
          left: `calc(50% + ${x}px)`,
          top: `calc(50% + ${y}px)`,
          transform: "translate(-50%, -50%)",
        }}
      >
        <div style={{ transform: `rotate(${cardRotation}deg) scale(0.5)` }}>
          <OpponentFan cardCount={seat.player.cardCount} />
        </div>
        <div className="flex flex-col items-center">
          <Avatar player={playerData} size="sm" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="absolute flex flex-col items-center"
      style={{
        left: `calc(50% + ${x}px)`,
        top: `calc(50% + ${y}px)`,
        transform: "translate(-50%, -50%)",
      }}
    >
      <div style={{ transform: `rotate(${cardRotation}deg) scale(0.5)`, marginBottom: 6 }}>
        <OpponentFan cardCount={seat.player.cardCount} />
      </div>
      <div className="flex flex-col items-center">
        <Avatar player={playerData} size="sm" />
      </div>
    </div>
  );
}

function SuitSelection() {
  const action = useAction<SelectSuitAction>();
  const selectSuitActions = useActions<SelectSuitAction>("select_suit");

  if (selectSuitActions.length === 0) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-2 mb-2 max-w-full">
      {selectSuitActions.map((suitAction) => (
        <Button
          key={suitAction.data}
          onClick={() => action("select_suit", suitAction.data)}
          className="flex items-center gap-2 shrink-0"
        >
          <SuitIcon suit={suitAction.data} />
          <span>{suitAction.data.charAt(0).toUpperCase() + suitAction.data.slice(1)}</span>
        </Button>
      ))}
    </div>
  );
}

function HandCard({
  card,
  interactive,
  onTap,
}: {
  card: { id: string; suit: string; rank: string };
  interactive: boolean;
  onTap: (cardId: string, el: HTMLElement) => void;
}) {
  const { ref } = useDraggable({ id: card.id, disabled: !interactive, feedback: "default" });

  return (
    <div
      ref={ref}
      data-card-id={card.id}
      onClick={(e) => {
        if (interactive) onTap(card.id, e.currentTarget);
      }}
      style={{ transform: "scale(0.85)" }}
    >
      <Crazy8sCard suit={card.suit} rank={card.rank} playable={interactive} />
    </div>
  );
}

function PlayerHand() {
  const hand = useCrazy8sStore((s) => s.state.hand);
  const playCard = useCrazy8sStore((s) => s.playCard);
  const action = useAction<PlayCardAction>();
  const playCardActions = useActions<PlayCardAction>("play_card");
  const { fly, getTargetRect, registerTarget } = useCardFly();
  const handRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    registerTarget("player-hand", handRef);
  }, [registerTarget]);

  const playableCardIds = new Set(playCardActions.map((a) => a.data.targetId));

  const handleTap = (cardId: string, el: HTMLElement) => {
    const card = hand.find((c) => c.id === cardId);
    if (!card) return;

    const fromRect = el.getBoundingClientRect();
    const toRect = getTargetRect("discard-pile");

    playCard(cardId);
    void action("play_card", { targetId: cardId });

    if (toRect) {
      fly({
        from: { x: fromRect.x, y: fromRect.y, width: fromRect.width, height: fromRect.height },
        to: { x: toRect.x, y: toRect.y, width: toRect.width, height: toRect.height },
        content: (
          <div style={{ transform: "scale(0.85)", transformOrigin: "top left" }}>
            <Crazy8sCard suit={card.suit} rank={card.rank} />
          </div>
        ),
      });
    }
  };

  return (
    <div id="tutorial-hand" ref={handRef}>
      <Fan
        items={hand.map((card) => ({
          ...card,
          interactive: playableCardIds.has(card.id),
        }))}
        renderItem={(card) => (
          <HandCard card={card} interactive={card.interactive} onTap={handleTap} />
        )}
      />
    </div>
  );
}

function DrawPile() {
  const drawPileCount = useCrazy8sStore((s) => s.state.drawPileCount);
  const drawCardOptimistic = useCrazy8sStore((s) => s.drawCard);
  const action = useAction<DrawCardAction>();
  const drawCardActions = useActions<DrawCardAction>("draw_card");
  const { fly, getTargetRect } = useCardFly();
  const drawRef = useRef<HTMLDivElement>(null);

  const canDraw = drawCardActions.length > 0;

  const handleDraw = () => {
    const fromRect = drawRef.current?.getBoundingClientRect();
    const lastCardRect = getTargetRect("player-hand");

    drawCardOptimistic();
    void action("draw_card");

    if (fromRect && lastCardRect) {
      fly({
        from: { x: fromRect.x, y: fromRect.y, width: fromRect.width, height: fromRect.height },
        to: {
          x: lastCardRect.x,
          y: lastCardRect.y,
          width: lastCardRect.width,
          height: lastCardRect.height,
        },
        content: <Crazy8sCard faceDown />,
        fadeOut: true,
      });
    }
  };

  return (
    <div style={{ position: "relative" }} ref={drawRef}>
      <Crazy8sCard
        faceDown
        playable={canDraw}
        onClick={handleDraw}
        className={canDraw ? "" : "opacity-60"}
      />
      <CountBadge count={drawPileCount} />
    </div>
  );
}

function DiscardPile() {
  const topDiscard = useCrazy8sStore((s) => s.state.topDiscard);
  const cardFlyRef = useRef<HTMLDivElement>(null);
  const { registerTarget } = useCardFly();
  const { ref: droppableRef, isDropTarget } = useDroppable({ id: "discard-pile" });

  React.useEffect(() => {
    registerTarget("discard-pile", cardFlyRef);
  }, [registerTarget]);

  return (
    <div ref={droppableRef} className={isDropTarget ? "ring-2 ring-game-highlight rounded-lg" : ""}>
      <div ref={cardFlyRef} className="relative">
        <EmptyCardSlot />
        {topDiscard && (
          <div className="absolute inset-0">
            <Crazy8sCard suit={topDiscard.suit} rank={topDiscard.rank} />
          </div>
        )}
      </div>
    </div>
  );
}

function SuitChip({ suit }: { suit: string }) {
  const isRed = RED_SUITS.has(suit);
  const bgClass = isRed ? "bg-game-suit-red" : "bg-game-suit-black";

  return (
    <div
      className={`w-10 h-10 rounded-full flex items-center justify-center text-2xl text-game-text shadow-lg ${bgClass}`}
    >
      {SUIT_SYMBOLS[suit]}
    </div>
  );
}

function ActiveSuitIndicator() {
  const activeSuit = useCrazy8sStore((s) => s.state.activeSuit);
  if (!activeSuit) return null;

  return (
    <div id="tutorial-suit">
      <SuitChip suit={activeSuit} />
    </div>
  );
}

function ViewerArea() {
  const selectSuitActions = useActions<SelectSuitAction>("select_suit");
  const showSuitSelection = selectSuitActions.length > 0;

  return (
    <div className="absolute bottom-1 inset-x-0 flex flex-col items-center gap-1 px-4">
      {showSuitSelection && <SuitSelection />}
      <div className="w-full">
        <PlayerHand />
      </div>
    </div>
  );
}

/**
 * Crazy 8s React client component.
 * Syncs server state into a Zustand store for optimistic updates.
 */
export function Crazy8sClient() {
  const { state, viewerId, isComplete } = useGameState<Crazy8sClientState>();
  const sync = useCrazy8sStore((s) => s.sync);
  const gamePlayers = useCrazy8sStore((s) => s.state.players);
  const playCard = useCrazy8sStore((s) => s.playCard);
  const action = useAction<PlayCardAction>();

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      if (event.canceled) return;
      const { source, target } = event.operation;
      if (!source || !target) return;
      if (String(target.id) !== "discard-pile") return;

      const cardId = String(source.id);
      playCard(cardId);
      void action("play_card", { targetId: cardId });
    },
    [playCard, action],
  );

  const tableSeats = getTableSeats(gamePlayers, viewerId);
  const opponentSeats = tableSeats.filter((s) => !s.isViewer);

  return (
    <DragAndDropProvider onDragEnd={handleDragEnd}>
      <GameShell showToasts={false}>
        <Toast className="top-12" toastClassName="rounded-full px-6 py-2" />
        <div className="relative w-full h-full bg-game-table-dark">
          {/* Circular table */}
          <div
            className="absolute left-1/2 bg-game-table rounded-full shadow-xl"
            style={{
              width: 320,
              height: 320,
              top: "42%",
              transform: "translate(-50%, -50%)",
              border: "8px solid #8b5a2b",
              boxShadow: "inset 0 0 30px rgba(0,0,0,0.3), 0 4px 20px rgba(0,0,0,0.4)",
            }}
          >
            {/* Opponent seats around the table */}
            {opponentSeats.map((seat) => (
              <TableSeatComponent key={seat.player.playerId} seat={seat} />
            ))}

            {/* Central play area */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
              <div
                id="tutorial-piles"
                className="flex items-center gap-3"
                style={{ transform: "scale(0.85)" }}
              >
                <DrawPile />
                <DiscardPile />
              </div>
              <ActiveSuitIndicator />
            </div>
          </div>

          {/* Viewer's hand at bottom */}
          <ViewerArea />
        </div>
      </GameShell>
    </DragAndDropProvider>
  );
}

export default Crazy8sClient;
