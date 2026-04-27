import { Link, useLocation } from "@tanstack/react-router";
import { Gamepad2, MessageSquarePlus, Users, WandSparkles } from "lucide-react";
import type React from "react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { LogoLink } from "@/components/ui/logo";
import { useHasGames } from "@/hooks/useHasGames";
import { isAdmin, useSession } from "@/lib/auth";
import { isLaunchUser } from "@/lib/routeConfig";
import { AdminPanelDropdown } from "./AdminPanelDropdown";
import { getActiveTabId, NAV_TABS, type NavTabDef } from "./navMatching";
import { TesterProfileDropdown } from "./TesterProfileDropdown";

export function AppFloatingNav() {
  const { pathname } = useLocation();
  const activeTabId = getActiveTabId(pathname);
  const tabs = useResolvedNavTabs();

  return (
    <nav
      className="md:hidden fixed left-4 right-4 z-50 flex items-center justify-around px-2 py-1.5 rounded-2xl bg-background/80 backdrop-blur-xl border border-border/50 shadow-md"
      style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 0.75rem)" }}
      aria-label="Main"
    >
      {tabs.map((tab) => (
        <FloatingNavButton key={tab.id} tab={tab} isActive={tab.id === activeTabId} />
      ))}
    </nav>
  );
}

function useResolvedNavTabs(): NavTabDef[] {
  const hasGames = useHasGames();
  return useMemo(
    () =>
      NAV_TABS.map((tab) =>
        tab.id === "sessions" ? { ...tab, path: hasGames ? "/sessions" : "/create" } : tab,
      ),
    [hasGames],
  );
}

const TAB_ICONS: Record<string, React.ReactNode> = {
  discover: <Gamepad2 />,
  sessions: <WandSparkles />,
  friends: <Users />,
};

interface FloatingNavButtonProps {
  tab: NavTabDef;
  isActive: boolean;
}

function FloatingNavButton({ tab, isActive }: FloatingNavButtonProps) {
  return (
    <Link
      to={tab.path}
      className={`relative flex min-w-[56px] flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium leading-tight transition-colors [&_svg]:h-5 [&_svg]:w-5 ${
        isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {TAB_ICONS[tab.id]}
      <span>{tab.label}</span>
    </Link>
  );
}

// ─── Shared top header ───────────────────────────────────────────────────────

interface AppShellNavProps {
  onOpenFeedback: () => void;
}

export function AppShellNav({ onOpenFeedback }: AppShellNavProps) {
  const { pathname } = useLocation();
  const { data: session } = useSession();
  const userIsAdmin = isAdmin(session?.user);
  const isGuest = !session?.user || isLaunchUser(session.user);
  const activeTabId = getActiveTabId(pathname);
  const tabs = useResolvedNavTabs();

  return (
    <nav
      className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur"
      aria-label="Primary"
    >
      <Container className="relative flex h-16 items-center justify-between gap-3 py-0 md:h-[4.5rem]">
        <LogoLink className="shrink-0" />

        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 md:flex">
          {tabs.map((tab) => (
            <FloatingNavButton key={tab.id} tab={tab} isActive={activeTabId === tab.id} />
          ))}
        </div>

        <HeaderActions
          userIsAdmin={userIsAdmin}
          isGuest={isGuest}
          onOpenFeedback={onOpenFeedback}
        />
      </Container>
    </nav>
  );
}

// ─── Header actions ──────────────────────────────────────────────────────────

interface HeaderActionsProps {
  userIsAdmin: boolean;
  isGuest: boolean;
  onOpenFeedback: () => void;
}

function HeaderActions({ userIsAdmin, isGuest, onOpenFeedback }: HeaderActionsProps) {
  if (userIsAdmin) {
    return (
      <div className="flex items-center gap-2">
        <FeedbackNavButton onClick={onOpenFeedback} />
        <AdminPanelDropdown />
        <TesterProfileDropdown />
      </div>
    );
  }

  if (isGuest) {
    return (
      <div className="flex items-center gap-2">
        <Link
          to="/sign-in"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:px-3 md:text-sm"
        >
          Log in
        </Link>
        <Link
          to="/sign-up"
          className="flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs text-primary-foreground transition-colors hover:bg-primary/90 md:px-3 md:text-sm"
        >
          Sign up
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <FeedbackNavButton onClick={onOpenFeedback} />
      <TesterProfileDropdown />
    </div>
  );
}

function FeedbackNavButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      className="gap-2 rounded-full px-2 text-muted-foreground hover:text-foreground"
      title="Send feedback"
    >
      <MessageSquarePlus className="w-4 h-4" />
      <span className="hidden md:inline">Feedback</span>
    </Button>
  );
}
