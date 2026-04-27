import { Icon, Meter, Timer } from "@fifth-door/loom-client";
import heartIcon from "@iconify-icons/mdi/heart";
import timerIcon from "@iconify-icons/mdi/timer";
import React from "react";

interface ScoreProps {
  value: number;
}

function Score({ value }: ScoreProps) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-sm font-medium opacity-70">Score</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

interface HeaderContentProps {
  score: number;
  lives: number;
  timerStartedAt: number | null;
}

export function HeaderContent({ score, lives, timerStartedAt }: HeaderContentProps) {
  const elapsed = React.useMemo(
    () => (timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0),
    [timerStartedAt],
  );

  return (
    <div className="flex w-full items-center justify-between px-6 py-2 text-game-contrast">
      <div className="flex items-center gap-1.5">
        <Icon icon={timerIcon} className="text-lg" />
        <Timer elapsed={elapsed} direction="up" className="text-sm font-semibold" />
      </div>
      <Score value={score} />
      <div id="tutorial-lives">
        <Meter value={lives} max={3} icon={heartIcon} />
      </div>
    </div>
  );
}
