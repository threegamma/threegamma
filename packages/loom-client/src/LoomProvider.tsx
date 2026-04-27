import React from "react";
import { TutorialProvider } from "./providers/Tutorial";
import type { LoomContextValue } from "./types";

const LoomContext = React.createContext<LoomContextValue | null>(null);

export interface LoomProviderProps {
  value: LoomContextValue;
  children: React.ReactNode;
}

/**
 * Provides game state and dispatch functions to game components.
 * The host (ReactGameRenderer) handles transport and passes data in.
 */
export function LoomProvider({ value, children }: LoomProviderProps) {
  return (
    <LoomContext.Provider value={value}>
      <TutorialProvider tutorialMode={value.tutorialMode} hostHints={value.tutorialHints}>
        {children}
      </TutorialProvider>
    </LoomContext.Provider>
  );
}

/**
 * Access the raw Loom context. Prefer useGameState and useAction for typed access.
 */
export function useLoomContext(): LoomContextValue {
  const ctx = React.useContext(LoomContext);
  if (!ctx) {
    throw new Error("useLoomContext must be used within a LoomProvider");
  }
  return ctx;
}
