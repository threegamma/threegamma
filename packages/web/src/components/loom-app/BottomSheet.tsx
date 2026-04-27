import { X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface BottomSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  title?: string;
  titleIcon?: ReactNode;
  maxHeight?: string;
  showCloseButton?: boolean;
}

/**
 * Reusable bottom sheet component with enter/exit animations.
 */
export function BottomSheet({
  isOpen,
  onOpenChange,
  children,
  title,
  titleIcon,
  maxHeight = "80vh",
  showCloseButton = true,
}: BottomSheetProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
        animationTimeoutRef.current = null;
      }
      setIsVisible(true);
      setIsAnimatingOut(false);
    } else if (isVisible && !isAnimatingOut) {
      setIsAnimatingOut(true);
      animationTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        setIsAnimatingOut(false);
        animationTimeoutRef.current = null;
      }, 250);
    }
  }, [isOpen, isVisible, isAnimatingOut]);

  useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  useEffect(() => {
    if (!isVisible) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isVisible, close]);

  if (!isVisible) return null;

  const animationClass = isAnimatingOut ? "animate-slide-down" : "animate-slide-up";

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-200 ${
          isAnimatingOut ? "opacity-0" : "opacity-100"
        }`}
        onClick={close}
      />

      {/* Sheet */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-2xl border-t border-border pb-safe flex flex-col ${animationClass}`}
        style={{ maxHeight }}
      >
        {/* Header */}
        {(title || showCloseButton) && (
          <div className="shrink-0 flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              {titleIcon}
              {title && <span className="text-sm font-heading text-foreground">{title}</span>}
            </div>
            {showCloseButton && (
              <Button
                type="button"
                onClick={close}
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full bg-muted hover:bg-accent"
              >
                <X className="w-4 h-4 text-muted-foreground" />
                <span className="sr-only">Close</span>
              </Button>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y">{children}</div>
      </div>
    </>
  );
}
