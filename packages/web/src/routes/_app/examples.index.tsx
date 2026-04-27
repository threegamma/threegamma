import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { z } from "zod";
import { GamesMode } from "@/components/loom-app/GamesMode";

const gamesSearchSchema = z.object({
  slug: z.string().optional(),
});

function GamesRoute() {
  const search = Route.useSearch();
  return <GamesMode slug={search.slug} />;
}

export const Route = createFileRoute("/_app/examples/")({
  component: GamesRoute,
  validateSearch: gamesSearchSchema,
  search: {
    middlewares: [stripSearchParams({ slug: undefined })],
  },
});
