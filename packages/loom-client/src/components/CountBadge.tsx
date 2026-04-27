import { cn } from "../lib/utils";

export interface CountBadgeProps {
  count: number;
  className?: string;
}

export function CountBadge({ count, className }: CountBadgeProps) {
  return (
    <div
      className={cn(
        "absolute -top-2 -right-2 w-6 h-6 rounded-full bg-game-text text-game-contrast text-[11px] font-bold flex items-center justify-center",
        className,
      )}
    >
      {count}
    </div>
  );
}
