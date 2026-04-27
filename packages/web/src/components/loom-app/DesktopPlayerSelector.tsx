import { Button } from "@/components/ui/button";
import type { MatchPlayer } from "@/hooks/useLobbyMatchStart";

interface DesktopPlayerSelectorProps {
  players: MatchPlayer[];
  viewingPlayer: number;
  onPlayerSwitch: (slot: number) => void;
}

export function DesktopPlayerSelector({
  players,
  viewingPlayer,
  onPlayerSwitch,
}: DesktopPlayerSelectorProps) {
  // Only show selector if there are local co-op players
  const hasLocalPlayers = players.some((p) => p.playerType === "local");
  if (!hasLocalPlayers || players.length <= 1) {
    return null;
  }

  return (
    <div className="hidden md:flex items-center gap-1 rounded-lg p-1 bg-card border border-border">
      {players.map((player) => (
        <Button
          key={player.slot}
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onPlayerSwitch(player.slot)}
          className={
            viewingPlayer === player.slot
              ? "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }
        >
          P{player.slot}
        </Button>
      ))}
    </div>
  );
}
