import { MatchStatus } from "@/components/ui/match-status";

interface MatchInfo {
  id: string;
  status: string;
  playerCount: number;
}

interface MatchInfoProps {
  match: MatchInfo;
}

export function MatchInfo({ match }: MatchInfoProps) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground">Match Info</h4>
      <div className="text-xs space-y-0.5">
        <div>
          Status: <MatchStatus status={match.status} />
        </div>
        <div>Players: {match.playerCount}</div>
        <div>
          Match ID: <span className="font-mono">{match.id}</span>
        </div>
      </div>
    </div>
  );
}
