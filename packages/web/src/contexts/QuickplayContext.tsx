import React from "react";

interface QuickplayContextValue {
  isQuickplayActive: boolean;
  setQuickplayActive: (active: boolean) => void;
}

const QuickplayContext = React.createContext<QuickplayContextValue | null>(null);

interface QuickplayProviderProps {
  children: React.ReactNode;
}

export function QuickplayProvider({ children }: QuickplayProviderProps) {
  const [isQuickplayActive, setQuickplayActive] = React.useState(false);

  const value = React.useMemo(
    () => ({ isQuickplayActive, setQuickplayActive }),
    [isQuickplayActive],
  );

  return <QuickplayContext.Provider value={value}>{children}</QuickplayContext.Provider>;
}

export function useQuickplay() {
  const context = React.useContext(QuickplayContext);
  if (!context) {
    throw new Error("useQuickplay must be used within a QuickplayProvider");
  }
  return context;
}
