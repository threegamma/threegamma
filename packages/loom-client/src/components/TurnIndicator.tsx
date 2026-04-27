import { AnimatePresence, motion } from "framer-motion";
import { cn } from "../lib/utils";

export interface TurnIndicatorProps {
  isMyTurn: boolean;
  myTurnText?: string;
  waitingText?: string;
  className?: string;
}

export function TurnIndicator({
  isMyTurn,
  myTurnText = "Your turn",
  waitingText = "Waiting for opponent...",
  className,
}: TurnIndicatorProps) {
  return (
    <div className={cn("text-center text-[13px] text-game-text-muted mt-2", className)}>
      <AnimatePresence mode="wait">
        <motion.span
          key={isMyTurn ? "my-turn" : "waiting"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {isMyTurn ? myTurnText : waitingText}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}
