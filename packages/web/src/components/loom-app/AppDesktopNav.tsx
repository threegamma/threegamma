import { Link, useLocation } from "@tanstack/react-router";
import { Compass, MessageSquare, MessageSquarePlus, Users } from "lucide-react";
import type React from "react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { LogoLink } from "@/components/ui/logo";
import { useHasGames } from "@/hooks/useHasGames";
import { isAdmin, useSession } from "@/lib/auth";
import { isLaunchUser } from "@/lib/routeConfig";
import { AdminPanelDropdown } from "./AdminPanelDropdown";
import { getActiveTabId, NAV_TABS, type NavTabDef } from "./navMatching";
import { TesterProfileDropdown } from "./TesterProfileDropdown";

const TAB_ICONS: Record<string, React.ReactNode> = {
  discover: <Compass className="w-4 h-4" />,
  sessions: <MessageSquare className="w-4 h-4" />,
  friends: <Users className="w-4 h-4" />,
};

function AppNavTabStrip({
  tabs,
  activeTabId,
}: {
  tabs: NavTabDef[];
  activeTabId: string | undefined;
}) {
  return (
    <div className="flex items-center gap-1">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          to={tab.path}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTabId === tab.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-accent"
          }`}
        >
          {TAB_ICONS[tab.id]}
          {tab.label}
        </Link>
      ))}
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
      className="text-muted-foreground hover:text-foreground"
      title="Send feedback"
    >
      <MessageSquarePlus className="w-4 h-4" />
      <span>Feedback</span>
    </Button>
  );
}

interface AppDesktopNavProps {
  onOpenFeedback: () => void;
}

/**
 * Desktop-only app bar: logo, section links, account/actions.
 */
export function AppDesktopNav({ onOpenFeedback }: AppDesktopNavProps) {
  const { pathname } = useLocation();
  const { data: session } = useSession();
  const userIsAdmin = isAdmin(session?.user);
  const hasGames = useHasGames();

  const activeTabId = getActiveTabId(pathname);
  const tabs = useMemo(
    () =>
      NAV_TABS.map((tab) =>
        tab.id === "sessions" ? { ...tab, path: hasGames ? "/sessions" : "/create" } : tab,
      ),
    [hasGames],
  );

  return (
    <nav
      className="hidden md:flex sticky top-0 z-20 shrink-0 border-b border-border bg-card items-center justify-between px-4 py-2"
      aria-label="Main"
    >
      <LogoLink />

      <AppNavTabStrip tabs={tabs} activeTabId={activeTabId} />

      <div className="flex items-center gap-2">
        {userIsAdmin ? (
          <>
            <FeedbackNavButton onClick={onOpenFeedback} />
            <AdminPanelDropdown />
            <TesterProfileDropdown />
          </>
        ) : !session?.user || isLaunchUser(session.user) ? (
          <>
            <Link
              to="/sign-in"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              Log in
            </Link>
            <Link
              to="/sign-up"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Sign up
            </Link>
          </>
        ) : (
          <>
            <FeedbackNavButton onClick={onOpenFeedback} />
            <TesterProfileDropdown />
          </>
        )}
      </div>
    </nav>
  );
}
