import type { IconKey } from "@fifth-door/loom";
import type { MatchWithLobby } from "@fifth-door/schemas";

import { Icon } from "@/components/ui/icon";

interface MatchStatusProps {
  match: MatchWithLobby;
}

export function MatchStatus({ match }: MatchStatusProps) {
  const getStatusIcon = (): IconKey => {
    switch (match.status) {
      case "waiting":
        return "hourglass";
      case "active":
        return "gamepad";
      case "completed":
        return "trophy";
      default:
        return "question";
    }
  };

  const getStatusTitle = () => {
    switch (match.status) {
      case "waiting":
        return "Getting Ready";
      case "active":
        return "Visual Layout Loading...";
      case "completed":
        return "Game Complete";
      default:
        return "Unknown Status";
    }
  };

  const getStatusDescription = () => {
    switch (match.status) {
      case "waiting":
        return "Waiting for all players to join...";
      case "active":
        return "Loading game interface...";
      case "completed":
        return "This match has finished. Check the match details for final results.";
      default:
        return "Unable to determine match state.";
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="text-center text-muted-foreground">
        <div className="mb-4 flex justify-center">
          <Icon icon={getStatusIcon()} className="w-16 h-16" />
        </div>
        <h3 className="text-lg font-semibold mb-2">{getStatusTitle()}</h3>
        <p className="text-sm">{getStatusDescription()}</p>
      </div>
    </div>
  );
}
