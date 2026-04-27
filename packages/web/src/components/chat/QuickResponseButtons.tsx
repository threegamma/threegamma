import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuickResponseButtonsProps {
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
  className?: string;
}

export function QuickResponseButtons({
  options,
  onSelect,
  disabled = false,
  className,
}: QuickResponseButtonsProps) {
  return (
    <div className={cn("flex flex-wrap gap-2 w-full", className)}>
      {options.map((option, index) => (
        <Button
          key={index}
          variant="outline"
          size="sm"
          onClick={() => onSelect(option)}
          disabled={disabled}
          className="text-sm bg-background hover:bg-primary/10 border-border/50 transition-all hover:border-primary/30 max-w-full whitespace-normal text-left h-auto py-2 px-3"
        >
          {option}
        </Button>
      ))}
    </div>
  );
}
