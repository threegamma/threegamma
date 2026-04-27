import { LoadingSpinner } from "./LoadingSpinner";

interface LoadingStateProps {
  message?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

export function LoadingState({
  message = "Loading...",
  size = "lg",
  className = "",
}: LoadingStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-8 space-y-4 ${className}`}>
      <LoadingSpinner size={size} />
      {message && <p className="text-gray-600 text-sm">{message}</p>}
    </div>
  );
}
