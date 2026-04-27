import { ArrowLeft, Gamepad2, Menu, Shield } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/lib/auth";
import { useAppShell } from "./AppShellContext";
import { MobileNavSheet } from "./MobileNavSheet";

interface ActionButton {
  icon: ReactNode;
  onClick: () => void;
}

interface MobileAppShellProps {
  children: ReactNode;
  navControls?: ReactNode | ((close: () => void) => ReactNode);
  isNavOpen?: boolean;
  onNavOpenChange?: (open: boolean) => void;
  hideNavTabs?: boolean;
  isGameMode?: boolean;
  hasGame?: boolean;
  onToggleGameMode?: () => void;
  onBackFromGame?: () => void;
}

interface ViewportVariantProps extends MobileAppShellProps {
  variant: "viewport";
  headerColor?: string;
  title: string;
  rightAction?: ActionButton;
  hideHeader?: boolean;
}

interface PageVariantProps extends MobileAppShellProps {
  variant: "page";
  inviteAction?: ActionButton;
}

type Props = ViewportVariantProps | PageVariantProps;

/**
 * Mobile shell for app pages. Handles nav sheet state internally.
 */
export function MobileAppShell(props: Props) {
  const { isNavSheetOpen, setNavSheetOpen } = useAppShell();
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    children,
    navControls,
    isNavOpen: controlledOpen,
    onNavOpenChange,
    hideNavTabs,
    isGameMode,
    hasGame,
    onToggleGameMode,
    onBackFromGame,
  } = props;

  const isAdmin = useIsAdmin();

  const isNavOpen = controlledOpen ?? isNavSheetOpen;
  const setIsNavOpen = onNavOpenChange ?? setNavSheetOpen;

  const handlePressStart = () => {
    longPressTimer.current = setTimeout(() => {}, 500);
  };

  const handlePressEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  // Page variant: content only, global shell owns brand/actions chrome
  if (props.variant === "page") {
    return (
      <div className="flex h-[calc(100dvh-4rem)] flex-col bg-background">
        <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      </div>
    );
  }

  // Viewport variant: full screen with header
  return (
    <div className="flex-1 flex w-full overflow-hidden bg-background">
      <div className="flex-1 w-full" style={{ backgroundColor: props.headerColor ?? "#074030" }}>
        {!props.hideHeader && (
          <div className="shrink-0 flex items-center justify-between px-4" style={{ height: 68 }}>
            {isGameMode && onBackFromGame ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onBackFromGame}
                className="size-10 rounded-full bg-white/20 text-white hover:bg-white/30"
                title="Back to chat"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsNavOpen(!isNavOpen)}
                  onMouseDown={handlePressStart}
                  onMouseUp={handlePressEnd}
                  onMouseLeave={handlePressEnd}
                  onTouchStart={handlePressStart}
                  onTouchEnd={handlePressEnd}
                  className="size-10 rounded-full bg-white/20 text-white hover:bg-white/30"
                >
                  <Menu className="w-5 h-5" />
                </Button>
                {hasGame && onToggleGameMode && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={onToggleGameMode}
                    className={`size-10 rounded-full text-white ${
                      isGameMode ? "bg-white/30 hover:bg-white/40" : "bg-white/20 hover:bg-white/30"
                    }`}
                    title={isGameMode ? "Exit game mode" : "Enter game mode"}
                  >
                    <Gamepad2 className="w-5 h-5" />
                  </Button>
                )}
              </div>
            )}

            <h1
              className="text-white font-display font-semibold truncate max-w-[75%] text-center"
              style={{ fontSize: "clamp(0.875rem, 4vw, 1.25rem)" }}
              title={props.title}
            >
              {props.title}
            </h1>

            {props.rightAction ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={props.rightAction.onClick}
                className="size-10 rounded-full bg-white/20 text-white hover:bg-white/30"
              >
                {props.rightAction.icon}
              </Button>
            ) : (
              <div className="w-10 h-10" />
            )}
          </div>
        )}

        {/* Content */}
        {children}
      </div>

      {/* Admin indicator */}
      {isAdmin && !isGameMode && (
        <div className="fixed top-4 right-4 z-50 flex items-center justify-center rounded-full border border-amber-500/30 bg-amber-500/20 p-2 shadow-lg backdrop-blur">
          <Shield className="w-4 h-4 text-amber-500" />
        </div>
      )}

      <MobileNavSheet isOpen={isNavOpen} onOpenChange={setIsNavOpen} hideNavTabs={hideNavTabs}>
        {navControls}
      </MobileNavSheet>
    </div>
  );
}
