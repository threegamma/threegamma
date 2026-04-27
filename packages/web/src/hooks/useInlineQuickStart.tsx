import type { Game } from "@fifth-door/schemas";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { orpc } from "@/lib/api";
import { useEnsureLaunchUser } from "./useEnsureLaunchUser";

interface InlineQuickStartResult {
  matchId: number | null;
  isStarting: boolean;
  startMatch: () => void;
  reset: () => void;
}

export function useInlineQuickStart(game: Pick<Game, "id" | "title">): InlineQuickStartResult {
  const queryClient = useQueryClient();
  const { ensureLaunchUser, isCreating: isCreatingUser } = useEnsureLaunchUser();

  const quickStartMutation = useMutation(
    orpc.lobbies.quickStart.mutationOptions({
      onSuccess: (result) => {
        if (result.success && result.matchId) {
          queryClient.invalidateQueries({
            queryKey: orpc.lobbies.current.key(),
          });
        } else {
          toast.error("Failed to start match", {
            description: result.message || "Unknown error",
          });
        }
      },
      onError: (error) => {
        toast.error("Failed to start match", {
          description: error.message,
        });
      },
    }),
  );

  const handleStart = async () => {
    const success = await ensureLaunchUser();
    if (!success) {
      toast.error("Failed to start match", {
        description: "Failed to create user",
      });
      return;
    }

    quickStartMutation.mutate({
      gameId: game.id,
    });
  };

  const reset = () => {
    quickStartMutation.reset();
  };

  return {
    matchId: quickStartMutation.data?.matchId ?? null,
    isStarting: quickStartMutation.isPending || isCreatingUser,
    startMatch: handleStart,
    reset,
  };
}
