import { createFileRoute, isNotFound, notFound } from "@tanstack/react-router";
import { GamePlayer } from "@/components/loom-app";
import { orpcClient } from "@/lib/api";
import { buildExistingMatchData } from "@/lib/match";

function MatchPlayerRoute() {
  const { match, existingMatch } = Route.useLoaderData();
  const game = match.lobby!.game!;

  return (
    <GamePlayer
      gameId={game.gameId}
      slug={game.slug}
      gameTitle={game.title}
      minPlayers={game.minPlayers}
      maxPlayers={game.maxPlayers}
      leaderboardMode={game.leaderboardMode}
      existingMatch={existingMatch}
    />
  );
}

export const Route = createFileRoute("/_app/matches/$matchId")({
  component: MatchPlayerRoute,
  loader: async ({ params }) => {
    try {
      const match = await orpcClient.matches.getById({ id: Number(params.matchId) });

      if (!match?.lobby?.game) {
        throw notFound();
      }

      const existingMatch = buildExistingMatchData(match.id, match);
      if (!existingMatch) {
        throw notFound();
      }

      return { match, existingMatch };
    } catch (error) {
      if (isNotFound(error)) throw error;
      throw notFound();
    }
  },
});
