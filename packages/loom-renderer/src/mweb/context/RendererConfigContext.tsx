import { createContext, type ReactNode, useContext, useMemo } from "react";
import { hashString } from "../utils/hash";

type IconLoadingStrategy = "direct" | "api";

/**
 * Callback for renderer errors (unknown component types, missing registry entries, etc.).
 * Wire this up to Sentry or your error reporting service.
 */
export type RendererErrorHandler = (message: string, context?: Record<string, unknown>) => void;

interface RendererConfigContextValue {
  /** Icon loading strategy */
  iconLoadingStrategy: IconLoadingStrategy;
  /** Stable seed for visual randomization. Derived from matchId when available. */
  skewSeed: number;
  /** Error handler for renderer issues (unknown component types, etc.) */
  onError: RendererErrorHandler;
}

const RendererConfigContext = createContext<RendererConfigContextValue | null>(null);

/** Fallback seed generated once per page load for when no matchId is available */
const RANDOM_FALLBACK_SEED = (Math.random() * 0xffffffff) >>> 0;

const defaultOnError: RendererErrorHandler = (message, context) => {
  console.error(`[LoomRenderer] ${message}`, context);
};

interface RendererConfigProviderProps {
  /** Icon loading strategy */
  iconLoadingStrategy?: IconLoadingStrategy;
  /** Match ID used to seed visual randomization so it's stable across rejoins */
  matchId?: string;
  /** Error handler for renderer issues. Defaults to console.error. */
  onError?: RendererErrorHandler;
  children: ReactNode;
}

export function RendererConfigProvider({
  iconLoadingStrategy = "direct",
  matchId,
  onError = defaultOnError,
  children,
}: RendererConfigProviderProps) {
  const value = useMemo(
    () => ({
      iconLoadingStrategy,
      skewSeed: matchId ? hashString(matchId) : RANDOM_FALLBACK_SEED,
      onError,
    }),
    [iconLoadingStrategy, matchId, onError],
  );

  return <RendererConfigContext.Provider value={value}>{children}</RendererConfigContext.Provider>;
}

/**
 * Hook to access renderer configuration.
 */
export function useRendererConfig(): RendererConfigContextValue {
  const context = useContext(RendererConfigContext);
  if (!context) {
    return {
      iconLoadingStrategy: "direct",
      skewSeed: RANDOM_FALLBACK_SEED,
      onError: defaultOnError,
    };
  }
  return context;
}
