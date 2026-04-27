import { Link, useLocation } from "@tanstack/react-router";
import { BookOpen, Compass, Gamepad2, LayoutGrid, Plus, Users, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { pathMatchesTab } from "./navMatching";

type MobileNavKey = "discover" | "create" | "my-games" | "friends" | "gallery" | "games";

interface NavTab {
  mode: MobileNavKey;
  label: string;
  icon: ReactNode;
  to: string;
}

const NAV_TABS: NavTab[] = [
  {
    mode: "discover",
    label: "Discover",
    icon: <Compass className="w-5 h-5" />,
    to: "/discover",
  },
  {
    mode: "create",
    label: "Create",
    icon: <Plus className="w-5 h-5" />,
    to: "/create",
  },
  {
    mode: "my-games",
    label: "My Games",
    icon: <Gamepad2 className="w-5 h-5" />,
    to: "/sessions",
  },
  {
    mode: "friends",
    label: "Friends",
    icon: <Users className="w-5 h-5" />,
    to: "/friends",
  },
  {
    mode: "gallery",
    label: "Gallery",
    icon: <LayoutGrid className="w-5 h-5" />,
    to: "/gallery",
  },
  {
    mode: "games",
    label: "Examples",
    icon: <BookOpen className="w-5 h-5" />,
    to: "/examples",
  },
];

function getCurrentMode(pathname: string): MobileNavKey {
  const activeTab = NAV_TABS.find((tab) => pathMatchesTab(pathname, tab.to));
  return activeTab?.mode ?? "discover";
}

interface MobileNavSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  children?: ReactNode | ((close: () => void) => ReactNode);
  hideNavTabs?: boolean;
}

/**
 * Mobile navigation sheet (section links and profile).
 */
export function MobileNavSheet({
  isOpen,
  onOpenChange,
  children,
  hideNavTabs = false,
}: MobileNavSheetProps) {
  const location = useLocation();
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
        animationTimeoutRef.current = null;
      }
      setIsVisible(true);
      setIsAnimatingOut(false);
    } else if (isVisible && !isAnimatingOut) {
      setIsAnimatingOut(true);
      animationTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        setIsAnimatingOut(false);
        animationTimeoutRef.current = null;
      }, 250);
    }
  }, [isOpen, isVisible, isAnimatingOut]);

  useEffect(() => {
    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, []);

  const currentMode = getCurrentMode(location.pathname);
  const close = useCallback(() => onOpenChange(false), [onOpenChange]);

  useEffect(() => {
    if (!isVisible) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isVisible, close]);

  const renderedChildren = typeof children === "function" ? children(close) : children;

  if (!isVisible) return null;

  const animationClass = isAnimatingOut ? "animate-slide-down" : "animate-slide-up";

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-200 ${
          isAnimatingOut ? "opacity-0" : "opacity-100"
        }`}
        onClick={close}
      />

      {/* Sheet */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 bg-card rounded-t-2xl border-t border-border pb-safe max-h-[80vh] flex flex-col ${animationClass}`}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 pt-4 pb-2">
          <Link
            to="/discover"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Logo className="w-5 h-5" />
            <span className="text-sm font-heading text-foreground">Fifth Door</span>
          </Link>
          <Button
            type="button"
            onClick={close}
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-full bg-muted hover:bg-accent"
          >
            <X className="w-4 h-4 text-muted-foreground" />
            <span className="sr-only">Close navigation</span>
          </Button>
        </div>

        {/* Primary Nav Tabs */}
        {!hideNavTabs && (
          <div className="shrink-0 px-4 py-3 border-b border-border">
            <div className="flex justify-around">
              {NAV_TABS.map((tab) => {
                const isActive = tab.mode === currentMode;
                return (
                  <Link
                    key={tab.mode}
                    to={tab.to}
                    className={`flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent"
                    }`}
                  >
                    {tab.icon}
                    <span className="text-xs font-medium whitespace-nowrap">{tab.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode-specific controls */}
        {renderedChildren && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 touch-pan-y">{renderedChildren}</div>
        )}
      </div>
    </>
  );
}
