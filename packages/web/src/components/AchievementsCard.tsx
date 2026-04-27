import type { AchievementItem } from "@fifth-door/schemas";
import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  Compass,
  Crown,
  Flame,
  FlameKindling,
  Lock,
  Medal,
  Milestone,
  Rocket,
  Trophy,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { orpc } from "@/lib/api";

const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  "first-puzzle": Milestone,
  "speed-demon": Zap,
  "flawless-run": Crown,
  "on-a-roll": Flame,
  "high-roller": Trophy,
  explorer: Compass,
  "top-ten": Medal,
  dedicated: Rocket,
  "perfect-week": FlameKindling,
  century: Crown,
};

function AchievementTile({ achievement }: { achievement: AchievementItem }) {
  const Icon = ACHIEVEMENT_ICONS[achievement.slug] ?? Trophy;

  return (
    <div
      className={`rounded-lg border p-3 transition-colors ${
        achievement.earned
          ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950"
          : "border-muted bg-muted/30 opacity-40"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            achievement.earned
              ? "bg-amber-500 text-white"
              : "bg-muted-foreground/10 text-muted-foreground/50"
          }`}
        >
          {achievement.earned ? <Icon className="h-4.5 w-4.5" /> : <Lock className="h-4 w-4" />}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium leading-tight">{achievement.name}</div>
          <div className="text-xs text-muted-foreground mt-0.5">{achievement.description}</div>
        </div>
      </div>
    </div>
  );
}

export function AchievementsCard() {
  const { data, isLoading } = useQuery(orpc.achievements.list.queryOptions());

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Achievements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  const achievements = data?.achievements ?? [];
  const earnedCount = achievements.filter((a) => a.earned).length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Achievements</CardTitle>
          <span className="text-sm text-muted-foreground">
            {earnedCount} / {achievements.length}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {achievements.map((achievement) => (
            <AchievementTile key={achievement.slug} achievement={achievement} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
