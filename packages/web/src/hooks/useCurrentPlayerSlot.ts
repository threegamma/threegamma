import type { LobbyPlayer } from "@fifth-door/schemas";
import { useSession } from "@/lib/auth";
import { getUserPlayerSlot } from "@/lib/playerUtils";

/**
 * Hook to get the current user's player slot in a match
 * Returns the playerSlot number (1-indexed) that maps directly to framework player IDs
 */
export function useCurrentPlayerSlot(lobbyPlayers?: LobbyPlayer[]): number | null {
  const { data: session } = useSession();

  if (!session?.user?.id || !lobbyPlayers) {
    return null;
  }

  return getUserPlayerSlot(lobbyPlayers, session.user.id);
}
