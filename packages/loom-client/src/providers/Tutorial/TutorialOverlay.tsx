import { useCallback, useEffect, useRef, useState } from "react";
import {
  useCurrentTutorialHint,
  useNextTutorialStep,
  useTutorialMode,
  useTutorialProgress,
} from "./TutorialProvider";

interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const HINT_BAR_HEIGHT = 120;
const SPOTLIGHT_PADDING = 8;

function computePosition(rect: TargetRect): "top" | "bottom" {
  const targetBottom = rect.y + rect.height + SPOTLIGHT_PADDING;
  const targetTop = rect.y - SPOTLIGHT_PADDING;

  const overlapsBottom = targetBottom > window.innerHeight - HINT_BAR_HEIGHT;
  const overlapsTop = targetTop < HINT_BAR_HEIGHT;

  // If would overlap both, prefer bottom (default)
  if (overlapsBottom && !overlapsTop) {
    return "top";
  }
  return "bottom";
}

/**
 * Orchestrates tutorial UI: manages target element measurement/elevation,
 * and renders the spotlight + hint bar when appropriate.
 */
export function TutorialOverlay() {
  const tutorialMode = useTutorialMode();
  const currentHint = useCurrentTutorialHint();
  const nextStep = useNextTutorialStep();
  const { current, total, isComplete } = useTutorialProgress();
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [position, setPosition] = useState<"top" | "bottom">("bottom");
  const [visible, setVisible] = useState(false);
  const hintIdRef = useRef<string | null>(null);
  const originalStylesRef = useRef<{ position: string; zIndex: string } | null>(null);

  const measureTarget = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) {
      return null;
    }

    const targetBounds = target.getBoundingClientRect();

    // Store original styles before modifying
    originalStylesRef.current = {
      position: target.style.position,
      zIndex: target.style.zIndex,
    };

    // Elevate the target element above the overlay
    target.style.position = "relative";
    target.style.zIndex = "50";

    return {
      x: targetBounds.left,
      y: targetBounds.top,
      width: targetBounds.width,
      height: targetBounds.height,
    };
  }, []);

  const resetTargetStyles = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (target && originalStylesRef.current) {
      target.style.position = originalStylesRef.current.position;
      target.style.zIndex = originalStylesRef.current.zIndex;
    }
    originalStylesRef.current = null;
  }, []);

  useEffect(() => {
    if (!tutorialMode || !currentHint) {
      // Reset z-index on previous target when tutorial ends
      if (hintIdRef.current) {
        resetTargetStyles(hintIdRef.current);
      }
      setRect(null);
      setVisible(false);
      hintIdRef.current = null;
      return;
    }

    const isNewHint = hintIdRef.current !== currentHint.id;

    // Reset z-index on previous target when moving to new hint
    if (isNewHint && hintIdRef.current) {
      resetTargetStyles(hintIdRef.current);
    }

    hintIdRef.current = currentHint.id;

    if (isNewHint) {
      setVisible(false);
    }

    // Wait for layout to settle, then measure and show
    const timer = setTimeout(() => {
      const measured = measureTarget(currentHint.id);
      if (measured) {
        setRect(measured);
        setPosition(computePosition(measured));
        // Small delay before fading in
        setTimeout(() => setVisible(true), 50);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [tutorialMode, currentHint, measureTarget, resetTargetStyles]);

  // Re-measure on window resize
  useEffect(() => {
    if (!tutorialMode || !currentHint) return;

    const handleResize = () => {
      const measured = measureTarget(currentHint.id);
      if (measured) {
        setRect(measured);
        setPosition(computePosition(measured));
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [tutorialMode, currentHint, measureTarget]);

  // Don't render anything if tutorial is inactive or complete
  if (!tutorialMode || !currentHint || isComplete) {
    return null;
  }

  const isLastStep = current === total;

  // Don't render hint bar until we have measured the target and computed position
  if (!rect) {
    return null;
  }

  return (
    <>
      <TutorialSpotlight rect={rect} visible={visible} />
      <TutorialHintBar
        hint={currentHint.hint}
        current={current}
        total={total}
        isLastStep={isLastStep}
        onNext={nextStep}
        position={position}
      />
    </>
  );
}

interface TutorialSpotlightProps {
  rect: TargetRect | null;
  visible: boolean;
}

function TutorialSpotlight({ rect, visible }: TutorialSpotlightProps) {
  if (!rect) {
    return null;
  }

  const padding = 8;
  const borderRadius = 12;

  const holeX = rect.x - padding;
  const holeY = rect.y - padding;
  const holeWidth = rect.width + padding * 2;
  const holeHeight = rect.height + padding * 2;

  return (
    <svg
      className="fixed inset-0 pointer-events-none transition-opacity duration-200"
      style={{
        zIndex: 40,
        opacity: visible ? 1 : 0,
      }}
      width="100%"
      height="100%"
      aria-hidden="true"
    >
      <title>Tutorial spotlight overlay</title>
      <defs>
        <mask id="tutorial-spotlight-mask">
          <rect width="100%" height="100%" fill="white" />
          <rect
            x={holeX}
            y={holeY}
            width={holeWidth}
            height={holeHeight}
            rx={borderRadius}
            ry={borderRadius}
            fill="black"
          />
        </mask>
      </defs>

      <rect
        width="100%"
        height="100%"
        fill="rgba(0, 0, 0, 0.6)"
        mask="url(#tutorial-spotlight-mask)"
      />

      <rect
        x={holeX}
        y={holeY}
        width={holeWidth}
        height={holeHeight}
        rx={borderRadius}
        ry={borderRadius}
        fill="none"
        stroke="white"
        strokeWidth="3"
      />
    </svg>
  );
}

interface TutorialHintBarProps {
  hint: string;
  current: number;
  total: number;
  isLastStep: boolean;
  onNext: () => void;
  position: "top" | "bottom";
}

function TutorialHintBar({
  hint,
  current,
  total,
  isLastStep,
  onNext,
  position,
}: TutorialHintBarProps) {
  const isTop = position === "top";

  return (
    <div
      className={`fixed left-0 right-0 p-3 pointer-events-auto ${isTop ? "top-0" : "bottom-0"}`}
      style={{
        zIndex: 60,
        paddingTop: isTop ? "max(12px, env(safe-area-inset-top))" : undefined,
        paddingBottom: isTop ? undefined : "max(12px, env(safe-area-inset-bottom))",
      }}
    >
      <div
        className="rounded-xl shadow-lg overflow-hidden"
        style={{ backgroundColor: "var(--game-header)" }}
      >
        <div className="p-4 flex items-center gap-4">
          <p className="flex-1 text-white text-base leading-normal">{hint}</p>

          <button
            type="button"
            onClick={onNext}
            className="shrink-0 px-4 py-2 rounded-lg font-medium text-white transition-all active:scale-95"
            style={{ backgroundColor: "rgba(255,255,255,0.2)" }}
          >
            {isLastStep ? "Done" : "Next"}
          </button>
        </div>

        <div className="h-1 bg-black/20">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${(current / total) * 100}%`,
              backgroundColor: "rgba(255,255,255,0.5)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
