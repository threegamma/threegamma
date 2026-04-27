import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

export function LoadingSpinner({ className, size = "md" }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
    xl: "h-16 w-16",
  };

  return (
    <>
      <style>
        {`
          @keyframes spinPulse {
            0%   { transform: rotate(0deg) scale(1); }
            35%  { transform: rotate(360deg) scale(1); }
            55%  { transform: rotate(720deg) scale(1); }
            75%  { transform: rotate(720deg) scale(0.9); }
            85%  { transform: rotate(720deg) scale(1.1); }
            100% { transform: rotate(720deg) scale(1); }
          }
          
          .spinner {
            animation: spinPulse 4s ease-in-out infinite;
          }
        `}
      </style>
      <div className={cn("spinner", sizeClasses[size], className)}>
        <Logo />
      </div>
    </>
  );
}
