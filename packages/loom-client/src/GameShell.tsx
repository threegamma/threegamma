import type React from "react";
import { FitColumn } from "./components/FitColumn";
import { Header } from "./components/Header";
import { Toast } from "./components/Toast";
import { useLoomContext } from "./LoomProvider";
import { CardFlyProvider } from "./providers/CardFlyOverlay";
import { TutorialOverlay } from "./providers/Tutorial";

export interface GameShellProps {
  /** Content for the header's center slot (replaces game title) */
  headerContent?: React.ReactNode;
  /** Keyboard area — pinned below game content, never scrolls */
  keyboardArea?: React.ReactNode;
  /** Game content — owns the full layout of the game canvas */
  children: React.ReactNode;
  /** Show toast notifications (default: true). Set false to render custom Toast. */
  showToasts?: boolean;
}

export function GameShell({
  headerContent,
  keyboardArea,
  children,
  showToasts = true,
}: GameShellProps) {
  const { gameTitle: contextGameTitle } = useLoomContext();

  return (
    <CardFlyProvider>
      <div className="flex flex-col h-full w-full overflow-hidden font-sans">
        <Header headerContent={headerContent} gameTitle={contextGameTitle} />

        <div className="flex-1 min-h-0 rounded-t-3xl bg-game-background overflow-hidden flex flex-col">
          <FitColumn className="flex-1 min-h-0">{children}</FitColumn>
          <div className="shrink-0" style={{ height: "var(--game-shell-bottom-inset, 0px)" }} />
        </div>

        {keyboardArea && <div className="shrink-0">{keyboardArea}</div>}

        {showToasts && <Toast />}

        <TutorialOverlay />
      </div>
    </CardFlyProvider>
  );
}
