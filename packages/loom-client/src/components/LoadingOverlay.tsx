import type { IconifyIcon } from "@iconify/types";
import { AnimatePresence, motion } from "framer-motion";
import type React from "react";

import { Icon } from "./Icon";

export interface LoadingOverlayProps {
  /** Whether the overlay is visible */
  visible: boolean;
  /** Loading message displayed next to the spinner */
  message: string;
  /** Optional icon displayed above the spinner */
  icon?: IconifyIcon;
  /** Optional content rendered below the message */
  children?: React.ReactNode;
}

/**
 * Animated loading overlay positioned above game content.
 * Uses --game-header / --game-primary CSS tokens for consistent styling.
 *
 * Render inside GameShell children with `visible` bound to a Zustand
 * `isSubmitting` flag — set before dispatching the action, cleared on state sync.
 */
export function LoadingOverlay({ visible, message, icon, children }: LoadingOverlayProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
        >
          <motion.div
            initial={{ y: -20, scale: 0.95 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: -20, scale: 0.95, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="px-6 py-5 rounded-2xl shadow-2xl flex flex-col items-center gap-3 border border-white/20 pointer-events-auto"
            style={{
              background:
                "linear-gradient(135deg, var(--game-header, var(--game-primary)) 0%, color-mix(in srgb, var(--game-header, var(--game-primary)) 87%, transparent) 100%)",
            }}
          >
            {icon && <Icon icon={icon} className="text-3xl" />}
            <div className="flex items-center gap-3">
              <div
                className="w-6 h-6 border-[3px] border-white/30 border-t-white rounded-full shrink-0 animate-spin"
                style={{ animationDuration: "0.8s" }}
              />
              <span className="text-game-contrast font-medium text-lg tracking-wide">
                {message}
              </span>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
