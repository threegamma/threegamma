import type { TutorialHint } from "@fifth-door/loom";
import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type { TutorialHint } from "@fifth-door/loom";

interface TutorialContextValue {
  /** Whether tutorial mode is active */
  tutorialMode: boolean;
  /** All registered hints in order */
  hints: TutorialHint[];
  /** The current hint being shown (null if none) */
  currentHint: TutorialHint | null;
  /** Current step index (0-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps: number;
  /** Whether tutorial is complete */
  isComplete: boolean;
  /** Advance to the next tutorial step */
  nextStep: () => void;
  /** Register hints from a game component */
  registerHints: (hints: TutorialHint[]) => void;
}

const TutorialContext = createContext<TutorialContextValue | null>(null);

interface TutorialProviderProps {
  /** Whether tutorial mode is enabled */
  tutorialMode?: boolean;
  /** Hints provided by the host (server-driven) */
  hostHints?: TutorialHint[];
  children: ReactNode;
}

export function TutorialProvider({
  tutorialMode = false,
  hostHints = [],
  children,
}: TutorialProviderProps) {
  // Client-registered hints (from useTutorialHints)
  const [clientHints, setClientHints] = useState<TutorialHint[]>([]);

  // Current step index
  const [currentStep, setCurrentStep] = useState(0);

  // Track previous tutorial mode to detect when it's turned on
  const prevTutorialMode = useRef(tutorialMode);

  // Reset step when tutorial mode is turned on
  useEffect(() => {
    if (tutorialMode && !prevTutorialMode.current) {
      setCurrentStep(0);
    }
    prevTutorialMode.current = tutorialMode;
  }, [tutorialMode]);

  // Merge host hints with client hints (host hints take priority/come first)
  const hints = useMemo(() => {
    if (hostHints.length > 0) {
      return hostHints;
    }
    return clientHints;
  }, [hostHints, clientHints]);

  const totalSteps = hints.length;
  const isComplete = currentStep >= totalSteps;

  const currentHint = useMemo(() => {
    if (!tutorialMode || isComplete || hints.length === 0) {
      return null;
    }
    return hints[currentStep] ?? null;
  }, [tutorialMode, isComplete, hints, currentStep]);

  const nextStep = useCallback(() => {
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
  }, [totalSteps]);

  const registerHints = useCallback((newHints: TutorialHint[]) => {
    setClientHints((prev) => {
      if (
        prev.length === newHints.length &&
        prev.every((h, i) => h.id === newHints[i].id && h.hint === newHints[i].hint)
      ) {
        return prev;
      }
      return newHints;
    });
  }, []);

  const value = useMemo(
    () => ({
      tutorialMode,
      hints,
      currentHint,
      currentStep,
      totalSteps,
      isComplete,
      nextStep,
      registerHints,
    }),
    [
      tutorialMode,
      hints,
      currentHint,
      currentStep,
      totalSteps,
      isComplete,
      nextStep,
      registerHints,
    ],
  );

  return <TutorialContext.Provider value={value}>{children}</TutorialContext.Provider>;
}

/** Get whether tutorial mode is active */
export function useTutorialMode(): boolean {
  const context = useContext(TutorialContext);
  return context?.tutorialMode ?? false;
}

/** Get the full tutorial context */
export function useTutorialContext(): TutorialContextValue | null {
  return useContext(TutorialContext);
}

/** Get the current tutorial hint */
export function useCurrentTutorialHint(): TutorialHint | null {
  const context = useContext(TutorialContext);
  return context?.currentHint ?? null;
}

/** Get tutorial progress info */
export function useTutorialProgress(): { current: number; total: number; isComplete: boolean } {
  const context = useContext(TutorialContext);
  return {
    current: (context?.currentStep ?? 0) + 1,
    total: context?.totalSteps ?? 0,
    isComplete: context?.isComplete ?? true,
  };
}

/** Get function to advance to next tutorial step */
export function useNextTutorialStep(): () => void {
  const context = useContext(TutorialContext);
  return context?.nextStep ?? (() => {});
}

/**
 * Register tutorial hints for this game.
 * Call once at the top level of your game component.
 * Order in the array determines tutorial step order.
 * The hint IDs must match element IDs in the DOM.
 *
 * @example
 * ```tsx
 * useTutorialHints([
 *   { id: "tutorial-board", hint: "This is the game board" },
 * ]);
 *
 * // Elements just need matching id attributes
 * <div id="tutorial-board">...</div>
 * ```
 */
export function useTutorialHints(hints: TutorialHint[]): void {
  const context = useContext(TutorialContext);
  const registerHints = context?.registerHints;

  useEffect(() => {
    registerHints?.(hints);
  }, [registerHints, hints]);
}
