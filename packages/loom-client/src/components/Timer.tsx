import React from "react";
import { cn } from "../lib/utils";

interface TimerBase {
  /** Seconds elapsed since the timer started. */
  elapsed: number;
  className?: string;
}

interface TimerUp extends TimerBase {
  direction: "up";
}

interface TimerFrozen extends TimerBase {
  direction: "frozen";
}

interface TimerDown extends TimerBase {
  direction: "down";
  /** Total seconds for countdown. */
  limit: number;
  /** Called once when countdown reaches zero. */
  onComplete?: () => void;
  /** Seconds remaining threshold for low-time warning styling (default: 30). */
  lowWarningSeconds?: number;
}

export type TimerDirection = "up" | "down" | "frozen";
export type TimerProps = TimerUp | TimerFrozen | TimerDown;

export function Timer(props: TimerProps) {
  const { elapsed, direction, className } = props;
  const limit = direction === "down" ? props.limit : undefined;
  const onComplete = direction === "down" ? props.onComplete : undefined;
  const lowWarningSeconds = direction === "down" ? (props.lowWarningSeconds ?? 30) : 0;

  const [displaySeconds, setDisplaySeconds] = React.useState(() =>
    computeDisplay(elapsed, direction, limit),
  );
  const baseTimeRef = React.useRef(Date.now());
  const completeFiredRef = React.useRef(false);

  React.useEffect(() => {
    baseTimeRef.current = Date.now();
    completeFiredRef.current = false;
    setDisplaySeconds(computeDisplay(elapsed, direction, limit));
  }, [elapsed, direction, limit]);

  React.useEffect(() => {
    if (direction === "frozen") return;

    const update = () => {
      const delta = (Date.now() - baseTimeRef.current) / 1000;
      const currentElapsed = elapsed + delta;

      if (direction === "down" && limit != null) {
        const remaining = Math.max(0, limit - currentElapsed);
        setDisplaySeconds(Math.floor(remaining));
        if (remaining <= 0 && !completeFiredRef.current) {
          completeFiredRef.current = true;
          onComplete?.();
        }
      } else {
        setDisplaySeconds(Math.floor(currentElapsed));
      }
    };

    update();
    const interval = setInterval(update, direction === "down" ? 100 : 1000);
    return () => clearInterval(interval);
  }, [elapsed, direction, limit, onComplete]);

  const isLow = direction === "down" && displaySeconds > 0 && displaySeconds < lowWarningSeconds;
  const minutes = Math.floor(displaySeconds / 60);
  const seconds = displaySeconds % 60;

  return (
    <span
      className={cn("font-mono tabular-nums", isLow && "text-game-error animate-pulse", className)}
    >
      {minutes}:{seconds.toString().padStart(2, "0")}
    </span>
  );
}

function computeDisplay(elapsed: number, direction: TimerDirection, limit?: number): number {
  if (direction === "down" && limit != null) return Math.max(0, Math.floor(limit - elapsed));
  return Math.floor(elapsed);
}
