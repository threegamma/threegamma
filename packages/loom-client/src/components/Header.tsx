import menuIcon from "@iconify-icons/mdi/dots-vertical";
import type React from "react";
import { useLoomContext } from "../LoomProvider";
import { Icon } from "./Icon";

export interface HeaderProps {
  headerContent?: React.ReactNode;
  gameTitle?: string;
}

function MenuButton() {
  const handleClick = () => {
    window.postMessage({ type: "MENU_OPEN" }, "*");
    if (window.parent !== window) {
      window.parent.postMessage({ type: "MENU_OPEN" }, "*");
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="w-11 h-11 flex items-center justify-center"
      aria-label="Open menu"
    >
      <span className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors text-white">
        <Icon icon={menuIcon} size="sm" />
      </span>
    </button>
  );
}

export function Header({ headerContent, gameTitle }: HeaderProps) {
  const { headerRightHidden } = useLoomContext();

  return (
    <div
      className="min-h-11 shrink-0 flex items-center px-2 text-white"
      style={{ background: "var(--game-header, var(--game-primary))" }}
    >
      {/* Left slot - reserved for future use (back button, etc.) */}
      <div className="w-8 shrink-0" />

      {/* Center - game header content or title fallback */}
      <div className="flex-1 flex items-center justify-center min-w-0">
        {headerContent ?? <span className="text-sm font-semibold">{gameTitle ?? ""}</span>}
      </div>

      {/* Right slot - menu button (hidden when host renders its own) */}
      <div className="shrink-0 flex items-center justify-center">
        {!headerRightHidden && <MenuButton />}
      </div>
    </div>
  );
}
