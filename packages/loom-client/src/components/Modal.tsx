import { AnimatePresence, motion } from "framer-motion";
import type React from "react";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

/**
 * Dismissible modal overlay for informational content, confirmation dialogs,
 * settings, and any content the player pulls up and dismisses.
 *
 * Handles backdrop overlay, tap-to-dismiss, and entry/exit animation.
 * Games compose their own content inside — Modal provides only the container.
 *
 * Do NOT use for game-over screens — those are owned by the platform.
 *
 * @example
 * const [showInfo, setShowInfo] = React.useState(false);
 *
 * <Modal open={showInfo} onClose={() => setShowInfo(false)} title="How to Play">
 *   <p className="text-game-text-muted text-sm">Tap tiles to select them...</p>
 * </Modal>
 */
export function Modal({ open, onClose, title, children }: ModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-game-overlay"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="bg-game-background rounded-xl shadow-xl p-5 mx-4 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            {title && <div className="text-center font-medium text-game-text mb-3">{title}</div>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
