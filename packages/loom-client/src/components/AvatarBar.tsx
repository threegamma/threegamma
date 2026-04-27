import type { PlayerDisplay } from "../types";
import { AvatarBarItem } from "./AvatarBarItem";

export interface AvatarBarProps {
  players: PlayerDisplay[];
}

export function AvatarBar({ players }: AvatarBarProps) {
  if (players.length === 0) return null;

  return (
    <div
      className="shrink-0 border-t-2 border-white/30 overflow-x-auto [&::-webkit-overflow-scrolling:touch]"
      style={{ background: "var(--game-header, var(--game-primary))" }}
    >
      <div className="flex flex-row justify-center min-w-min gap-5 px-3">
        {players.map((p) => (
          <AvatarBarItem key={p.playerId} player={p} />
        ))}
      </div>
    </div>
  );
}
