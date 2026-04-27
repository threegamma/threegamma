import { AnimatePresence, motion } from "framer-motion";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "../lib/utils";
import { type ToastData, useToasts } from "../useToasts";

export interface ToastProps {
  /** Applied to the container (position, layout) */
  className?: string;
  /** Applied to each toast item (colors, size, etc.) */
  toastClassName?: string;
}

const toastStyles: Record<ToastData["type"], React.CSSProperties> = {
  success: {
    backgroundColor: "var(--toast-success-bg, #dcfce7)",
    color: "var(--toast-success-text, #166534)",
    borderColor: "var(--toast-success-border, #86efac)",
  },
  error: {
    backgroundColor: "var(--toast-error-bg, #fee2e2)",
    color: "var(--toast-error-text, #991b1b)",
    borderColor: "var(--toast-error-border, #fca5a5)",
  },
  warning: {
    backgroundColor: "var(--toast-warning-bg, #fef9c3)",
    color: "var(--toast-warning-text, #854d0e)",
    borderColor: "var(--toast-warning-border, #fde68a)",
  },
  info: {
    backgroundColor: "var(--toast-info-bg, #f3f4f6)",
    color: "var(--toast-info-text, #1f2937)",
    borderColor: "var(--toast-info-border, #d1d5db)",
  },
};

const SWIPE_THRESHOLD = 60;
const SWIPE_VELOCITY = 300;
const STACK_OFFSET = 4;
const STACK_SCALE = 0.98;
const STACK_OPACITY = 0.7;
const EXPANDED_GAP = 58;
const MAX_VISIBLE_STACKED = 2;

/**
 * Toast notification component that displays game event toasts.
 * Shows one toast at a time with stacked cards behind indicating queue.
 * Tap to expand and see all queued toasts; tap to collapse.
 */
export function Toast({ className, toastClassName }: ToastProps) {
  const { visibleToast, queuedToasts, dismiss } = useToasts();
  const [expanded, setExpanded] = useState(false);

  const hasQueue = queuedToasts.length > 0;
  const allToasts = visibleToast ? [visibleToast, ...queuedToasts] : queuedToasts;

  // Collapse when all toasts are dismissed
  useEffect(() => {
    if (expanded && allToasts.length === 0) {
      setExpanded(false);
    }
  }, [expanded, allToasts.length]);

  const handleToastClick = useCallback(
    (id: string) => {
      if (expanded) {
        setExpanded(false);
      } else if (hasQueue) {
        setExpanded(true);
      } else {
        dismiss(id);
      }
    },
    [expanded, hasQueue, dismiss],
  );

  const handleBackdropClick = useCallback(() => {
    setExpanded(false);
  }, []);

  if (!visibleToast && queuedToasts.length === 0) {
    return null;
  }

  return (
    <>
      <AnimatePresence>
        {expanded && (
          <motion.div
            className="fixed inset-0 z-40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleBackdropClick}
          />
        )}
      </AnimatePresence>
      <div className={cn("fixed top-16 inset-x-0 z-50 flex flex-col items-center", className)}>
        <div className="relative flex flex-col items-center">
          <AnimatePresence initial={false}>
            {allToasts.map((toast, index) => {
              const isHidden = !expanded && index > MAX_VISIBLE_STACKED;
              if (isHidden) return null;

              return (
                <ToastItem
                  key={toast.id}
                  toast={toast}
                  index={index}
                  expanded={expanded}
                  queueCount={queuedToasts.length}
                  onClick={() => handleToastClick(toast.id)}
                  onSwipeDismiss={() => dismiss(toast.id)}
                  toastClassName={toastClassName}
                />
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

interface ToastItemProps {
  toast: ToastData;
  index: number;
  expanded: boolean;
  queueCount: number;
  onClick: () => void;
  onSwipeDismiss: () => void;
  toastClassName?: string;
}

function ToastItem({
  toast,
  index,
  expanded,
  queueCount,
  onClick,
  onSwipeDismiss,
  toastClassName,
}: ToastItemProps) {
  const isTop = index === 0;
  const isStacked = !expanded && index > 0;
  const isInteractive = isTop || expanded;

  const y = expanded ? index * EXPANDED_GAP : index * STACK_OFFSET;
  const scale = isStacked ? STACK_SCALE ** index : 1;
  const opacity = isStacked ? STACK_OPACITY ** index : 1;

  const wasHiddenInStack = index > MAX_VISIBLE_STACKED;
  const initialY = wasHiddenInStack ? MAX_VISIBLE_STACKED * STACK_OFFSET : -20;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      drag={isInteractive ? "y" : false}
      dragConstraints={{ top: -120, bottom: 0 }}
      dragElastic={0.2}
      onDragEnd={(_, { offset, velocity }) => {
        if (offset.y < -SWIPE_THRESHOLD || velocity.y < -SWIPE_VELOCITY) {
          onSwipeDismiss();
        }
      }}
      initial={{ opacity: 0, y: initialY }}
      animate={{ opacity, y, scale }}
      exit={{ opacity: 0, y: -20 }}
      whileTap={isInteractive ? { scale: 0.97 } : undefined}
      transition={{
        type: "spring",
        stiffness: 500,
        damping: 35,
        opacity: { duration: 0.15 },
      }}
      style={{
        ...toastStyles[toast.type],
        position: "absolute",
        zIndex: 10 - index,
        pointerEvents: isStacked ? "none" : "auto",
      }}
      className={cn(
        "px-6 py-3.5 rounded-xl text-md font-medium text-center w-max",
        "max-w-[calc(100vw-1rem)] border shadow-sm backdrop-blur-sm cursor-pointer touch-none select-none",
        toastClassName,
      )}
    >
      {toast.message}
      {isTop && !expanded && queueCount > 0 && (
        <motion.span
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full bg-game-text text-game-background text-xs font-semibold"
        >
          +{queueCount}
        </motion.span>
      )}
    </motion.button>
  );
}
