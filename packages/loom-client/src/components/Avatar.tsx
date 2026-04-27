import { getUsernameInitials } from "@fifth-door/loom";
import { cn } from "../lib/utils";
import type { PlayerDisplay } from "../types";
import { Icon } from "./Icon";

type AvatarSize = "sm" | "md" | "lg";

interface AvatarProps {
  player: PlayerDisplay;
  size?: AvatarSize;
}

const sizeClasses: Record<AvatarSize, string> = {
  sm: "w-8 h-8 text-sm",
  md: "w-12 h-12 text-base",
  lg: "w-16 h-16 text-xl",
};

const iconBadgeSizes: Record<AvatarSize, { size: number; offset: number; iconClass: string }> = {
  sm: { size: 20, offset: -8, iconClass: "text-[11px]" },
  md: { size: 22, offset: -6, iconClass: "text-xs" },
  lg: { size: 26, offset: -4, iconClass: "text-sm" },
};

function getAvatarShadow(active: boolean): string {
  if (active) {
    return `0 0 0 3px var(--game-interactive), 0 0 8px color-mix(in oklch, var(--game-interactive) 50%, transparent)`;
  }
  return "0 0 0 2px rgba(255,255,255,0.5)";
}

export function Avatar({ player, size = "sm" }: AvatarProps) {
  const displayInitials = getUsernameInitials(player.username);
  const isActive = player.active;
  const badgeSize = iconBadgeSizes[size];

  const handleClick = () => {
    window.parent.postMessage({ type: "PLAYER_TAPPED", player }, "*");
  };

  return (
    <div className="relative">
      <div
        className={cn(
          sizeClasses[size],
          "rounded-full bg-game-disabled flex items-center justify-center overflow-hidden shrink-0 transition-all duration-200 cursor-pointer active:scale-95",
        )}
        style={{ boxShadow: getAvatarShadow(isActive) }}
        onClick={handleClick}
      >
        <span className="font-semibold text-game-contrast">{displayInitials}</span>
      </div>
      {player.icon && (
        <div
          className="absolute flex items-center justify-center rounded-full pointer-events-none"
          style={{
            top: badgeSize.offset,
            right: badgeSize.offset,
            width: badgeSize.size,
            height: badgeSize.size,
            backgroundColor: "rgba(30, 41, 59, 0.85)",
            lineHeight: 1,
          }}
        >
          <Icon icon={player.icon} className={cn(badgeSize.iconClass, "text-white")} />
        </div>
      )}
    </div>
  );
}
