import { ViewportContainerContext } from "@fifth-door/loom-renderer";
import React from "react";

/** Viewport root for in-app play UIs so BottomDrawer portals stay inside the play surface. */
export function PlayViewportContainer({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [container, setContainer] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    setContainer(ref.current);
  }, []);

  return (
    <div ref={ref} className="h-full relative">
      <ViewportContainerContext.Provider value={{ container }}>
        {children}
      </ViewportContainerContext.Provider>
    </div>
  );
}

export function playDialogContentClassName(isMobile: boolean): string {
  return isMobile
    ? "inset-0 top-0 left-0 h-[100dvh] w-screen max-w-none max-h-none translate-x-0 translate-y-0 rounded-none border-0 bg-background p-0"
    : "h-[calc(100dvh-2rem)] w-[min(560px,calc(100vw-2rem))] max-w-none max-h-none overflow-hidden bg-background p-0";
}
