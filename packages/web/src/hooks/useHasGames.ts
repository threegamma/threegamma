import { useQuery } from "@tanstack/react-query";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";

/**
 * Returns whether the signed-in user has at least one session/game.
 * Only fires the query when the user is authenticated.
 */
export function useHasGames(): boolean | undefined {
  const { data: session } = useSession();
  const { data } = useQuery({
    ...orpc.loom.listSessions.queryOptions({ input: { limit: 1 } }),
    enabled: !!session?.user,
  });
  return data ? data.sessions.length > 0 : undefined;
}
