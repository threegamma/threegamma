import { Clock, Users } from "lucide-react";

interface GameMetadataProps {
  minPlayers: number;
  maxPlayers: number;
  estimatedDurationMinutes: number | null;
}

export function GameMetadata({
  minPlayers,
  maxPlayers,
  estimatedDurationMinutes,
}: GameMetadataProps) {
  return (
    <div className="flex items-center gap-8 text-sm">
      {/* Play Time */}
      {estimatedDurationMinutes && (
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-brand-primary" />
          <div>
            <div className="text-xs text-muted-foreground">Play Time:</div>
            <div className="font-medium">{estimatedDurationMinutes} min</div>
          </div>
        </div>
      )}

      {/* Players */}
      <div className="flex items-center gap-2">
        <Users className="h-5 w-5 text-brand-primary" />
        <div>
          <div className="text-xs text-muted-foreground">Players:</div>
          <div className="font-medium">
            {minPlayers === maxPlayers ? minPlayers : `${minPlayers}-${maxPlayers}`}
          </div>
        </div>
      </div>
    </div>
  );
}
