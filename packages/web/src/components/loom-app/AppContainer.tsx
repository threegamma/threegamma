import { useLocation } from "@tanstack/react-router";
import type React from "react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { AppFloatingNav, AppShellNav } from "./AppFloatingNav";
import { useAppShell } from "./AppShellContext";
import { pathMatchesTab } from "./navMatching";
import { FeedbackDialog } from "./studio/FeedbackDialog";

interface AppContainerProps {
  children: React.ReactNode;
}

/**
 * Shell layout for the signed-in web app (nav, theme chrome, feedback).
 * Desktop: Top nav with section links, framed content.
 * Mobile: Full-screen content, no shell browser chrome.
 */
export function AppContainer({ children }: AppContainerProps) {
  const { pathname } = useLocation();
  const { headerColorOverride } = useAppShell();
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const showFloatingNav = !pathMatchesTab(pathname, "/sessions");

  const feedbackMetadata = {
    sessionId: null as string | null,
    gameId: null as number | null,
    matchId: null as number | null,
    matchState: null as Record<string, unknown> | null,
    renderer: "web" as const,
    viewMode: "chat" as const,
  };

  const activeColor = headerColorOverride ?? "#ffffff";
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", activeColor);
    }
    document.body.style.backgroundColor = activeColor;

    return () => {
      document.body.style.backgroundColor = "";
      if (meta) {
        meta.setAttribute("content", "#ffffff");
      }
    };
  }, [activeColor]);

  return (
    <div className="flex min-h-screen flex-col">
      <AppShellNav onOpenFeedback={() => setShowFeedbackDialog(true)} />
      {showFloatingNav && <AppFloatingNav />}

      <main className={cn("relative flex flex-1 flex-col", showFloatingNav && "pb-20 md:pb-0")}>
        {children}
      </main>

      <FeedbackDialog
        isOpen={showFeedbackDialog}
        onClose={() => setShowFeedbackDialog(false)}
        metadata={feedbackMetadata}
      />
    </div>
  );
}
