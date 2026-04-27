import { createFileRoute, redirect } from "@tanstack/react-router";

interface AppIndexSearch {
  redirect?: string;
}

export const Route = createFileRoute("/_app/")({
  validateSearch: (search: Record<string, unknown>): AppIndexSearch => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  beforeLoad: ({ search }) => {
    const destination = search.redirect || "/discover";
    throw redirect({ to: destination, replace: true });
  },
});
