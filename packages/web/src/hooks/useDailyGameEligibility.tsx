import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";

export function useDailyGameEligibility(gameId: number, date: string, enabled = true) {
  const { data: session } = useSession();

  return useQuery({
    ...orpc.lobbies.checkDailyGameEligibility.queryOptions({
      input: { gameId, date },
    }),
    enabled: enabled && !!session?.user?.id && !!date,
    staleTime: 0,
    select: (data) => ({
      canPlay: data.canPlay,
      hasPlayed: !data.canPlay,
      matchStatus: data.matchStatus as string | undefined,
      reason: data.reason,
    }),
  });
}
