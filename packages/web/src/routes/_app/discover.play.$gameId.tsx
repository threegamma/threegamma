import { createFileRoute, notFound } from "@tanstack/react-router";
import { z } from "zod";
import { DiscoverPlayModal } from "@/components/loom-app/DiscoverPlayModal";
import { orpcClient } from "@/lib/api";
import { buildExistingMatchData } from "@/lib/match";

const discoverPlaySearchSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  matchId: z.coerce.number().optional(),
  lobbyId: z.coerce.number().optional(),
  password: z.string().optional(),
  lobby: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .optional()
    .transform((v) => v === true || v === "true"),
});

function DiscoverPlay() {
  const { game, existingMatch } = Route.useLoaderData();
  const { date, lobby, lobbyId, password } = Route.useSearch();

  return (
    <DiscoverPlayModal
      game={game}
      targetDate={date}
      existingMatch={existingMatch}
      initialLobbyId={lobbyId}
      lobbyPassword={password}
      initialLobbyOpen={lobby}
    />
  );
}

export const Route = createFileRoute("/_app/discover/play/$gameId")({
  component: DiscoverPlay,
  validateSearch: discoverPlaySearchSchema,
  loaderDeps: ({ search }) => ({ matchId: search.matchId }),
  loader: async ({ params, deps }) => {
    const game = await orpcClient.games.getById({ id: Number(params.gameId) });
    if (!game) {
      throw notFound();
    }

    if (deps.matchId) {
      try {
        const match = await orpcClient.matches.getById({ id: deps.matchId });
        const existingMatch = match ? buildExistingMatchData(deps.matchId, match) : null;
        if (existingMatch) {
          return { game, existingMatch };
        }
      } catch {
        // Match not found or error - continue without existingMatch
      }
    }

    return { game, existingMatch: undefined };
  },
});
