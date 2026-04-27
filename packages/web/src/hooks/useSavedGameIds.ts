import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { orpc } from "@/lib/api";
import { useSession } from "@/lib/auth";

export function useSavedGameIds() {
  const { data: session } = useSession();

  const { data: savedGames = [] } = useQuery({
    ...orpc.savedGames.list.queryOptions(),
    enabled: !!session?.user,
  });

  return useMemo(() => new Set(savedGames.map((game) => game.id)), [savedGames]);
}
