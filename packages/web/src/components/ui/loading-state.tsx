import { LoadingSpinner } from "@/components/ui/loading-spinner";

interface LoadingStateProps {
  message?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

export function LoadingState({
  message = "Loading...",
  size = "lg",
  className = "container mx-auto px-4 py-8 max-w-4xl",
}: LoadingStateProps) {
  return (
    <div className={className}>
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <LoadingSpinner size={size} />
        {message && <p className="text-muted-foreground text-sm">{message}</p>}
      </div>
    </div>
  );
}
