import { AnimatePresence, motion } from "framer-motion";

interface AnswerPanelProps {
  position: number;
  text: string;
  points: number;
  revealed: boolean;
}

export function AnswerPanel({ position, text, points, revealed }: AnswerPanelProps) {
  return (
    <div className="relative w-full min-h-12 perspective-500">
      <AnimatePresence mode="wait" initial={false}>
        {!revealed ? (
          <motion.div
            key="hidden"
            className="flex items-center px-3 py-2 min-h-12 border-b-2 border-dashed border-game-disabled"
            initial={{ rotateX: 0 }}
            exit={{ rotateX: 90, opacity: 0 }}
            transition={{ duration: 0.15 }}
            style={{ transformOrigin: "bottom center", backfaceVisibility: "hidden" }}
          >
            <span className="text-lg font-bold text-game-text">{position}</span>
          </motion.div>
        ) : (
          <motion.div
            key="revealed"
            className="flex items-center justify-between px-3 py-2 min-h-12 border-b-2 border-game-border"
            initial={{ rotateX: -90, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            transition={{ duration: 0.3, type: "spring", stiffness: 200, damping: 20 }}
            style={{ transformOrigin: "top center", backfaceVisibility: "hidden" }}
          >
            <span className="font-semibold text-game-text uppercase text-sm break-words flex-1 mr-2">
              {text}
            </span>
            <span className="text-sm font-bold text-game-primary tabular-nums shrink-0">
              {points}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
