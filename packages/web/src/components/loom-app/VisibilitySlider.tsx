import { Button } from "@/components/ui/button";

export type GameVisibility = "draft" | "published" | "featured";

interface VisibilitySliderProps {
  value: GameVisibility;
  onChange: (value: GameVisibility) => void;
  disabled?: boolean;
}

const VISIBILITY_OPTIONS: { value: GameVisibility; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "featured", label: "Featured" },
];

export function VisibilitySlider({ value, onChange, disabled }: VisibilitySliderProps) {
  return (
    <div className="shrink-0 flex items-center bg-muted rounded-lg p-0.5">
      {VISIBILITY_OPTIONS.map((option) => {
        const isActive = value === option.value;
        const isDisabled = disabled && option.value !== "draft";

        return (
          <Button
            key={option.value}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => !isDisabled && onChange(option.value)}
            disabled={isDisabled}
            className={`rounded-md px-3 py-1 text-xs ${
              isActive
                ? option.value === "featured"
                  ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/20 hover:text-amber-400"
                  : option.value === "published"
                    ? "bg-green-500/20 text-green-400 hover:bg-green-500/20 hover:text-green-400"
                    : "bg-background text-foreground shadow-sm hover:bg-background hover:text-foreground"
                : isDisabled
                  ? "cursor-not-allowed text-muted-foreground/40"
                  : "text-muted-foreground hover:text-foreground"
            }`}
            title={isDisabled ? "Game has no playable version" : undefined}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
