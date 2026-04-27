import { createContext, useContext } from "react";

interface ViewportContainerContextValue {
  container: HTMLElement | null;
}

export const ViewportContainerContext = createContext<ViewportContainerContextValue | null>(null);

export function useViewportContainer(): HTMLElement | null {
  const ctx = useContext(ViewportContainerContext);
  return ctx?.container ?? null;
}
