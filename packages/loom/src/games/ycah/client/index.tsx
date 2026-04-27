import {
  AvatarBar,
  Button,
  cn,
  GameShell,
  type PlayerDisplay,
  useAction,
  useActions,
  useAllActions,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { checkThick as checkThickIcon } from "@fifth-door/loom-client/icons/streamline-plump";
import type { IconifyIcon } from "@iconify/types";
import crownIcon from "@iconify-icons/game-icons/crown";
import timerSandIcon from "@iconify-icons/mdi/timer-sand";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type {
  AckAction,
  SelectWinnerAction,
  SubmitCardsAction,
  WhiteCard,
  YCAHAction,
  YCAHClientState,
} from "../state";
import { useYCAHStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-prompt",
    hint: "The Card Czar reads this prompt. Players submit cards to complete it.",
  },
  { id: "tutorial-hand", hint: "Tap cards from your hand to submit. Pick the funniest answer!" },
  {
    id: "tutorial-judging",
    hint: "The Czar picks the winner. Win 5 Orange Cards to win the game.",
  },
];

// ---------------------------------------------------------------------------
// Drag-to-scroll container
// ---------------------------------------------------------------------------

function ScrollRow({
  children,
  className,
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef({ active: false, startX: 0, scrollLeft: 0, didDrag: false });

  return (
    <div
      ref={ref}
      id={id}
      className={cn("overflow-x-auto", className)}
      style={{ scrollbarWidth: "none" }}
      onMouseDown={(e) => {
        drag.current = {
          active: true,
          startX: e.clientX,
          scrollLeft: ref.current!.scrollLeft,
          didDrag: false,
        };
      }}
      onMouseMove={(e) => {
        const d = drag.current;
        if (!d.active) return;
        const dx = e.clientX - d.startX;
        if (Math.abs(dx) > 3) d.didDrag = true;
        ref.current!.scrollLeft = d.scrollLeft - dx;
      }}
      onMouseUp={() => {
        drag.current.active = false;
      }}
      onMouseLeave={() => {
        drag.current.active = false;
      }}
      onClickCapture={(e) => {
        if (drag.current.didDrag) {
          e.stopPropagation();
          drag.current.didDrag = false;
        }
      }}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared card components
// ---------------------------------------------------------------------------

function PromptCard() {
  const card = useYCAHStore((s) => s.state.currentOrangeCard);
  if (!card) return null;

  return (
    <div
      id="tutorial-prompt"
      className="bg-game-primary rounded-2xl p-5 shadow-lg max-w-xs w-full mx-auto"
    >
      <p className="text-game-contrast font-bold text-lg leading-snug text-center">{card.text}</p>
    </div>
  );
}

function WhiteCardView({
  card,
  interactive,
  onClick,
}: {
  card: WhiteCard;
  interactive?: boolean;
  onClick?: () => void;
}) {
  return (
    <motion.div
      layout
      layoutId={card.id}
      onClick={interactive ? onClick : undefined}
      className={cn(
        "flex-shrink-0 rounded-xl p-2 w-[90px] h-[120px] flex items-center justify-center text-center",
        "bg-game-secondary text-game-text font-semibold leading-tight text-[11px] shadow-md border border-game-border",
        interactive ? "ring-2 ring-game-interactive cursor-pointer active:scale-95" : "opacity-90",
      )}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      {card.text}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Staging area — multi-pick card selection before submission
// ---------------------------------------------------------------------------

function FlippableCard({
  text,
  flipped,
  delay,
}: {
  text: string;
  flipped: boolean;
  delay: number;
}) {
  return (
    <div className="flex-shrink-0 w-[90px] h-[120px]" style={{ perspective: 600 }}>
      <motion.div
        className="relative w-full h-full"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.4, delay }}
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          className="absolute inset-0 rounded-xl p-2 flex items-center justify-center text-center bg-game-secondary text-game-text font-semibold leading-tight text-[11px] shadow-md border border-game-border"
          style={{ backfaceVisibility: "hidden" }}
        >
          {text}
        </div>
        <div
          className="absolute inset-0 rounded-xl bg-game-accent shadow-md"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        />
      </motion.div>
    </div>
  );
}

function StagingArea() {
  const { pickCount, viewerIsCzar } = useYCAHStore((s) => s.state);
  const hasSubmitted = useYCAHStore((s) => s.state.hasSubmitted);
  const viewerSubmission = useYCAHStore((s) => s.state.viewerSubmission);
  const pendingSelection = useYCAHStore((s) => s.pendingSelection);
  const deselectCard = useYCAHStore((s) => s.deselectCard);
  const [flipped, setFlipped] = React.useState(false);

  React.useEffect(() => {
    if (hasSubmitted) {
      const timer = setTimeout(() => setFlipped(true), 1000);
      return () => clearTimeout(timer);
    }
    setFlipped(false);
  }, [hasSubmitted]);

  if (viewerIsCzar) return null;

  if (hasSubmitted && viewerSubmission) {
    return (
      <ScrollRow className="flex gap-3 px-4 py-3 max-w-full justify-center">
        {viewerSubmission.map((card, i) => (
          <FlippableCard key={card.id} text={card.text} flipped={flipped} delay={i * 0.08} />
        ))}
      </ScrollRow>
    );
  }

  return (
    <ScrollRow className="flex gap-3 px-4 py-3 max-w-full justify-center">
      {pendingSelection.map((card) => (
        <div
          key={card.id}
          onClick={() => deselectCard(card.id)}
          className="flex-shrink-0 rounded-xl p-2 w-[90px] h-[120px] flex items-center justify-center text-center bg-game-secondary text-game-text font-semibold leading-tight text-[11px] shadow-md border border-game-border cursor-pointer ring-2 ring-game-interactive active:scale-95"
        >
          {card.text}
        </div>
      ))}
      {Array.from({ length: pickCount - pendingSelection.length }, (_, j) => (
        <div
          key={`slot-${j}`}
          className="flex-shrink-0 rounded-xl w-[90px] h-[120px] border-2 border-dashed border-game-border"
        />
      ))}
    </ScrollRow>
  );
}

// ---------------------------------------------------------------------------
// Filled sentences — orange card with blanks replaced by white card text
// ---------------------------------------------------------------------------

function fillBlanks(orangeText: string, cards: WhiteCard[]): { text: string; filled: boolean }[] {
  const parts = orangeText.split("_____");
  const segments: { text: string; filled: boolean }[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (parts[i]) segments.push({ text: parts[i], filled: false });
    if (i < parts.length - 1 && i < cards.length) {
      segments.push({ text: cards[i].text, filled: true });
    }
  }
  return segments;
}

function FilledSentence({
  orangeText,
  cards,
  interactive,
  selected,
  isWinner,
  onClick,
  delay,
}: {
  orangeText: string;
  cards: WhiteCard[];
  interactive?: boolean;
  selected?: boolean;
  isWinner?: boolean;
  onClick?: () => void;
  delay?: number;
}) {
  const segments = fillBlanks(orangeText, cards);

  const borderStyle = interactive
    ? selected
      ? "bg-game-secondary border-2 border-game-interactive shadow-md"
      : "bg-game-secondary border border-game-border shadow-sm cursor-pointer active:scale-[0.98]"
    : isWinner
      ? "bg-game-secondary border-2 border-game-success shadow-md"
      : "bg-game-secondary border border-game-border shadow-sm";

  return (
    <motion.button
      type="button"
      disabled={!interactive}
      onClick={interactive ? onClick : undefined}
      className={cn("w-full rounded-xl px-4 py-3 text-left text-sm leading-relaxed", borderStyle)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay ?? 0, duration: 0.3 }}
    >
      <p className="m-0">
        {segments.map((seg, i) =>
          seg.filled ? (
            <span key={i} className="font-bold text-game-text">
              {seg.text}
            </span>
          ) : (
            <span key={i} className="text-game-text-muted">
              {seg.text}
            </span>
          ),
        )}
      </p>
    </motion.button>
  );
}

function SentenceList() {
  const submissions = useYCAHStore((s) => s.state.submissions);
  const orangeCard = useYCAHStore((s) => s.state.currentOrangeCard);
  const phase = useYCAHStore((s) => s.state.phase);
  const roundResult = useYCAHStore((s) => s.state.roundResult);
  const czarSelection = useYCAHStore((s) => s.czarSelection);
  const selectSubmission = useYCAHStore((s) => s.selectSubmission);
  const selectWinnerActions = useActions<SelectWinnerAction>("selectWinner");

  if (submissions.length === 0 || !orangeCard) return null;

  const canSelect = selectWinnerActions.length > 0;
  const winningCardIds = roundResult ? new Set(roundResult.winningCards.map((c) => c.id)) : null;
  const isSinglePick = orangeCard.pickCount <= 1;

  return (
    <div id="tutorial-judging" className="flex flex-col gap-2 px-4 py-2 w-full max-w-sm mx-auto">
      {submissions.map((sub, i) => {
        const isWinner = winningCardIds ? sub.cards.some((c) => winningCardIds.has(c.id)) : false;
        const isSelected = czarSelection === sub.id;
        const revealDelay = phase === "judging" ? i * 0.15 : 0;

        const borderStyle = canSelect
          ? isSelected
            ? "bg-game-secondary border-2 border-game-interactive shadow-md"
            : "bg-game-secondary border border-game-border shadow-sm cursor-pointer active:scale-[0.98]"
          : isWinner
            ? "bg-game-secondary border-2 border-game-success shadow-md"
            : "bg-game-secondary border border-game-border shadow-sm";

        if (isSinglePick) {
          return (
            <motion.button
              key={sub.id}
              type="button"
              disabled={!canSelect}
              onClick={canSelect ? () => selectSubmission(sub.id) : undefined}
              className={cn(
                "w-full rounded-xl px-4 py-3 text-left text-sm leading-relaxed",
                borderStyle,
              )}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: revealDelay, duration: 0.3 }}
            >
              <p className="m-0 font-bold text-game-text">{sub.cards[0].text}</p>
            </motion.button>
          );
        }

        return (
          <FilledSentence
            key={sub.id}
            orangeText={orangeCard.text}
            cards={sub.cards}
            interactive={canSelect}
            selected={isSelected}
            isWinner={isWinner}
            onClick={() => selectSubmission(sub.id)}
            delay={revealDelay}
          />
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Play area + Player area — both switch on `phase` to stay in sync with
// game state. Each phase branch owns its rendering completely.
// ---------------------------------------------------------------------------

function PlayArea() {
  const phase = useYCAHStore((s) => s.state.phase);
  const roundResult = useYCAHStore((s) => s.state.roundResult);

  return (
    <div className="flex flex-col items-center justify-center gap-4 min-h-full py-2">
      <PromptCard />

      {phase === "submitting" && <StagingArea />}

      {(phase === "judging" || phase === "result") && <SentenceList />}

      {phase === "result" && roundResult && (
        <motion.p
          className="text-game-text font-bold text-base"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          {roundResult.winnerUsername} wins the round!
        </motion.p>
      )}
    </div>
  );
}

function PlayerHand() {
  const hand = useYCAHStore((s) => s.state.hand);
  const pickCount = useYCAHStore((s) => s.state.pickCount);
  const tapCard = useYCAHStore((s) => s.tapCard);
  const action = useAction<SubmitCardsAction>();
  const submitCardsActions = useActions<SubmitCardsAction>("submitCards");

  const canPlay = submitCardsActions.length > 0;

  const handleCardTap = (cardId: string) => {
    if (!canPlay) return;
    const currentPending = useYCAHStore.getState().pendingSelection;
    const allIds = [...currentPending.map((c) => c.id), cardId];

    tapCard(cardId, pickCount);

    if (allIds.length >= pickCount) {
      void action("submitCards", allIds);
    }
  };

  return (
    <ScrollRow id="tutorial-hand" className="flex gap-2 px-3 py-2">
      <AnimatePresence mode="popLayout">
        {hand.map((card) => (
          <WhiteCardView
            key={card.id}
            card={card}
            interactive={canPlay}
            onClick={() => handleCardTap(card.id)}
          />
        ))}
      </AnimatePresence>
    </ScrollRow>
  );
}

function AckButton() {
  const roundResult = useYCAHStore((s) => s.state.roundResult);
  const markAcked = useYCAHStore((s) => s.markAcked);
  const action = useAction<AckAction>();
  const ackActions = useActions<AckAction>("ack");

  if (!roundResult) return null;

  const canAck = ackActions.length > 0;

  const handleAck = () => {
    if (!canAck) return;
    void action("ack");
    markAcked();
  };

  return (
    <div className="flex items-center justify-center py-3">
      {canAck ? (
        <Button onClick={handleAck}>Next Round</Button>
      ) : (
        <span className="text-game-text-muted font-semibold text-sm px-6 py-2.5 inline-block">
          Waiting for others... ({roundResult.ackedCount}/{roundResult.totalPlayers})
        </span>
      )}
    </div>
  );
}

function CzarConfirm() {
  const czarSelection = useYCAHStore((s) => s.czarSelection);
  const action = useAction<SelectWinnerAction>();
  const selectWinnerActions = useActions<SelectWinnerAction>("selectWinner");

  const canJudge = selectWinnerActions.length > 0;

  if (!canJudge || !czarSelection) return null;

  return (
    <div className="flex items-center justify-center py-3">
      <Button onClick={() => action("selectWinner", czarSelection)}>Confirm Winner</Button>
    </div>
  );
}

function PlayerArea() {
  const phase = useYCAHStore((s) => s.state.phase);
  const viewerIsCzar = useYCAHStore((s) => s.state.viewerIsCzar);
  const isComplete = useYCAHStore((s) => s.isComplete);
  const allActions = useAllActions<YCAHAction>();

  if (isComplete) return null;

  const canSubmit = allActions.some((a) => a.name === "submitCards");
  const canJudge = allActions.some((a) => a.name === "selectWinner");
  const canAck = allActions.some((a) => a.name === "ack");

  if (canAck) return <AckButton />;
  if (canJudge) return <CzarConfirm />;
  if (canSubmit) return <PlayerHand />;

  if (phase === "submitting" && viewerIsCzar) {
    return (
      <div className="text-center py-4">
        <span className="text-game-text-muted font-medium text-sm">You're the Card Czar</span>
      </div>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function YCAHClient() {
  const { state, viewerId, isComplete } = useGameState<YCAHClientState>();
  const sync = useYCAHStore((s) => s.sync);
  const players = useYCAHStore((s) => s.state.players);
  const phase = useYCAHStore((s) => s.state.phase);
  const winningScore = useYCAHStore((s) => s.state.winningScore);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  const displayPlayers: PlayerDisplay[] = players.map((p) => {
    let icon: IconifyIcon | undefined;
    if (p.isCzar) {
      icon = crownIcon;
    } else if (phase === "submitting") {
      icon = p.hasSubmitted ? checkThickIcon : timerSandIcon;
    }

    return {
      playerId: p.playerId,
      username: p.username,
      active:
        phase === "result" ? false : phase === "judging" ? p.isCzar : !p.isCzar && !p.hasSubmitted,
      icon,
      primaryStat: {
        label: "Score",
        value: `${p.score}/${winningScore}`,
      },
    };
  });

  return (
    <GameShell>
      <div className="flex flex-col h-full">
        <AvatarBar players={displayPlayers} />
        <div className="flex-1 min-h-0 overflow-y-auto">
          <PlayArea />
        </div>
        <div className="shrink-0">
          <PlayerArea />
        </div>
      </div>
    </GameShell>
  );
}

export default YCAHClient;
