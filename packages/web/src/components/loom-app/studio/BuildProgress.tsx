import type { BuildStage } from "@fifth-door/schemas";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface StageConfig {
  id: BuildStage;
  label: string;
}

const INITIAL_STAGES: StageConfig[] = [
  { id: "researching", label: "Exploring ideas" },
  { id: "building", label: "Building your game" },
  { id: "testing", label: "Play testing" },
  { id: "ready", label: "Ready to play!" },
];

const REMIX_STAGES: StageConfig[] = [
  { id: "researching", label: "Looking at existing game" },
  { id: "building", label: "Applying edits" },
  { id: "testing", label: "Play testing" },
  { id: "ready", label: "Ready to play!" },
];

const EDIT_STAGES: StageConfig[] = [
  { id: "researching", label: "Reviewing changes" },
  { id: "building", label: "Making edits" },
  { id: "ready", label: "Ready to play!" },
];

interface BuildProgressProps {
  stage: BuildStage | null;
  isEdit?: boolean;
  isRemix?: boolean;
  completed?: boolean;
}

export function BuildProgress({
  stage,
  isEdit = false,
  isRemix = false,
  completed = false,
}: BuildProgressProps) {
  const stages = isEdit ? EDIT_STAGES : isRemix ? REMIX_STAGES : INITIAL_STAGES;
  const effectiveStage = completed ? "ready" : stage;
  const currentIndex = effectiveStage ? stages.findIndex((s) => s.id === effectiveStage) : -1;
  const progressPercent =
    completed || effectiveStage === "ready"
      ? 100
      : currentIndex === -1
        ? 0
        : (currentIndex / stages.length) * 100;
  const activePercent = (1 / stages.length) * 100;

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card space-y-3",
        completed ? "px-4 pt-3 pb-2" : "p-4",
      )}
    >
      {!completed && (
        <div className="h-1.5 bg-muted rounded-full overflow-hidden flex">
          {progressPercent > 0 && (
            <div
              className={cn(
                "h-full transition-all duration-1000 ease-out shrink-0 rounded-full",
                effectiveStage === "ready" ? "bg-emerald-500" : "bg-primary",
              )}
              style={{ width: `${progressPercent}%` }}
            />
          )}
          {effectiveStage && effectiveStage !== "ready" && (
            <div
              className="h-full shrink-0 rounded-full overflow-hidden relative"
              style={{ width: `${activePercent}%` }}
            >
              <div className="absolute inset-0 bg-primary/15" />
              <div
                className="absolute inset-y-0 w-1/2 bg-primary/30 rounded-full blur-sm"
                style={{ animation: "buildSweep 2s ease-in-out infinite" }}
              />
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        {stages.map((s, i) => (
          <StageRow
            key={s.id}
            label={s.label}
            isComplete={completed || i < currentIndex}
            isCurrent={!completed && i === currentIndex}
          />
        ))}
      </div>

      <style>{`
        @keyframes buildSweep {
          0%, 100% { left: -10%; }
          50% { left: 60%; }
        }
        @keyframes buildPop {
          0% { transform: scale(0); }
          70% { transform: scale(1.3); }
          100% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

interface StageRowProps {
  label: string;
  isComplete: boolean;
  isCurrent: boolean;
}

function StageRow({ label, isComplete, isCurrent }: StageRowProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-sm transition-colors duration-500",
        isComplete && "text-primary",
        isCurrent && "text-foreground",
        !isComplete && !isCurrent && "text-muted-foreground/30",
      )}
    >
      {isComplete ? (
        <div className="w-3.5 h-3.5 shrink-0 flex items-center justify-center animate-[buildPop_0.3s_ease-out]">
          <Check className="w-3.5 h-3.5" />
        </div>
      ) : isCurrent ? (
        <span className="relative w-3.5 h-3.5 shrink-0 flex items-center justify-center">
          <span className="absolute w-2 h-2 rounded-full bg-primary animate-ping opacity-40" />
          <span className="w-2 h-2 rounded-full bg-primary" />
        </span>
      ) : (
        <span className="w-3.5 h-3.5 shrink-0 rounded-full border border-current inline-block" />
      )}
      <span>{label}</span>
    </div>
  );
}
