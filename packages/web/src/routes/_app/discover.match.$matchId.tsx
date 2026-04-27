import { createFileRoute, isNotFound, notFound } from "@tanstack/react-router";
import { DiscoverPlayModal } from "@/components/loom-app/DiscoverPlayModal";
import { orpcClient } from "@/lib/api";
import { buildExistingMatchData } from "@/lib/match";

function DiscoverMatch() {
  const { game, existingMatch } = Route.useLoaderData();

  return <DiscoverPlayModal game={game} existingMatch={existingMatch} />;
}

export const Route = createFileRoute("/_app/discover/match/$matchId")({
  component: DiscoverMatch,
  loader: async ({ params }) => {
    const matchId = Number(params.matchId);

    try {
      const match = await orpcClient.matches.getById({ id: matchId });
      if (!match?.lobby?.game) {
        throw notFound();
      }

      const game = await orpcClient.games.getById({ id: match.lobby.game.gameId });
      if (!game) {
        throw notFound();
      }

      const existingMatch = buildExistingMatchData(matchId, match);
      if (!existingMatch) {
        throw notFound();
      }

      return { game, existingMatch };
    } catch (error) {
      if (isNotFound(error)) throw error;
      throw notFound();
    }
  },
});
