import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

interface AppShellState {
  headerColorOverride: string | null;
  isNavSheetOpen: boolean;
  setHeaderColorOverride: (color: string | null) => void;
  setNavSheetOpen: (open: boolean) => void;
}

export const useAppShellStore = create<AppShellState>((set) => ({
  headerColorOverride: null,
  isNavSheetOpen: false,
  setHeaderColorOverride: (headerColorOverride) => set({ headerColorOverride }),
  setNavSheetOpen: (isNavSheetOpen) => set({ isNavSheetOpen }),
}));

export function useAppShell() {
  return useAppShellStore(
    useShallow((s) => ({
      headerColorOverride: s.headerColorOverride,
      setHeaderColorOverride: s.setHeaderColorOverride,
      isNavSheetOpen: s.isNavSheetOpen,
      setNavSheetOpen: s.setNavSheetOpen,
    })),
  );
}
