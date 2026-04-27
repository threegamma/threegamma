import { createFileRoute } from "@tanstack/react-router";
import { FriendLinkPage } from "@/components/FriendLinkPage";

interface FriendLinkSearch {
  gameId?: number;
  puzzles?: boolean;
}

function FriendLink() {
  const { code } = Route.useParams();
  const { gameId, puzzles } = Route.useSearch();
  return <FriendLinkPage code={code} gameId={gameId} puzzles={puzzles} />;
}

export const Route = createFileRoute("/friend/$code")({
  component: FriendLink,
  validateSearch: (search: Record<string, unknown>): FriendLinkSearch => ({
    gameId:
      typeof search.gameId === "string"
        ? Number(search.gameId)
        : typeof search.gameId === "number"
          ? search.gameId
          : undefined,
    puzzles: search.puzzles === "true" || search.puzzles === true || undefined,
  }),
});
