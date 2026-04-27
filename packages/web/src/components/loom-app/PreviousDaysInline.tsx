import type { PuzzlePreviousDay } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orpc } from "@/lib/api";
import { cn } from "@/lib/utils";

interface PreviousDaysInlineProps {
  gameId: number;
}

export function PreviousDaysInline({ gameId }: PreviousDaysInlineProps) {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery(
    orpc.puzzles.previousDays.queryOptions({ input: { gameId } }),
  );

  if (isLoading) return <PreviousDaysLoading />;
  if (!data || data.days.length === 0) return null;

  const handleSelect = (date: string) => {
    navigate({
      to: "/discover/play/$gameId",
      params: { gameId: String(gameId) },
      search: { date },
    });
  };

  return (
    <div className="w-full bg-white/10 rounded-xl p-4">
      <h3 className="text-sm text-white font-heading uppercase tracking-wide mb-3 text-center">
        Play Previous
      </h3>
      <div className="flex flex-wrap gap-2 justify-center">
        {data.days.map((day) => (
          <DayButton key={day.date} day={day} onSelect={handleSelect} />
        ))}
      </div>
    </div>
  );
}

interface DayButtonProps {
  day: PuzzlePreviousDay;
  onSelect: (date: string) => void;
}

function DayButton({ day, onSelect }: DayButtonProps) {
  const label = formatShortDate(day.date);
  const statusClass =
    day.status === "completed"
      ? "bg-white/5 text-white opacity-60"
      : day.status === "active"
        ? "bg-white/10 text-yellow-300"
        : "bg-white/15 text-white hover:bg-white/25";

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => onSelect(day.date)}
      className={cn("h-auto rounded-lg px-3 py-2 transition-colors", statusClass)}
    >
      <span className="flex items-center gap-1.5">
        {day.status === "completed" && <Check className="w-3 h-3" />}
        {label}
      </span>
    </Button>
  );
}

function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function PreviousDaysLoading() {
  return (
    <div className="w-full bg-white/10 rounded-xl p-4">
      <h3 className="text-sm text-white font-heading uppercase tracking-wide mb-3 text-center">
        Play Previous
      </h3>
      <div className="flex flex-wrap gap-2 justify-center">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-9 w-16 bg-white/10 animate-pulse rounded-lg" />
        ))}
      </div>
    </div>
  );
}
