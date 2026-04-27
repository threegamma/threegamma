import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { DoorOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orpcClient } from "@/lib/api";
import { cn } from "@/lib/utils";

interface LeaveButtonProps {
  matchId: number;
  lobbyId?: number;
  className?: string;
  children?: React.ReactNode;
  variant?: "default" | "icon-only";
}

export function LeaveButton({
  matchId,
  lobbyId,
  className = "",
  children,
  variant = "default",
}: LeaveButtonProps) {
  const router = useRouter();

  const leaveMatchMutation = useMutation({
    mutationFn: async ({ matchId, lobbyId }: { matchId: number; lobbyId?: number }) => {
      const promises = [orpcClient.matches.leaveMatch({ matchId })];

      // Also leave the lobby if it exists
      if (lobbyId) {
        promises.push(orpcClient.lobbies.leave({ lobbyId }));
      }

      await Promise.all(promises);
    },
    onSuccess: () => {
      // Navigate back to games page
      router.navigate({ to: "/" });
    },
  });

  const handleLeave = () => {
    leaveMatchMutation.mutate({ matchId, lobbyId });
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={variant === "icon-only" ? "sm" : "default"}
      onClick={handleLeave}
      disabled={leaveMatchMutation.isPending}
      className={cn(
        "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
        variant === "icon-only" && "px-3",
        className,
      )}
    >
      <DoorOpen className="w-4 h-4" aria-label="Leave match" />
      {children || (variant !== "icon-only" && "Leave")}
    </Button>
  );
}
