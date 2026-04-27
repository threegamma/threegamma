import { cn } from "../lib/utils";
import type { PlayerDisplay } from "../types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";

export function AvatarBarItem({ player }: { player: PlayerDisplay }) {
  return (
    <div className="flex flex-row items-center gap-1.5 min-w-[48px] py-3">
      <Avatar player={player} />
      {player.primaryStat && (
        <div className="flex flex-row items-center gap-1">
          {player.primaryStat.icon && (
            <Icon
              icon={player.primaryStat.icon}
              className={cn(
                "text-base opacity-90",
                player.primaryStat.iconClassName ?? "text-white",
              )}
            />
          )}
          <span className="text-xs font-semibold text-white/90 whitespace-nowrap">
            {player.primaryStat.value}
          </span>
        </div>
      )}
    </div>
  );
}
