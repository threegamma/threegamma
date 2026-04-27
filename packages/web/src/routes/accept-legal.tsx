import { createFileRoute } from "@tanstack/react-router";
import { LegalAcceptancePage } from "@/components/auth/LegalAcceptancePage";

interface AcceptLegalSearch {
  redirect?: string;
}

function AcceptLegalRoute() {
  const { redirect } = Route.useSearch();
  return <LegalAcceptancePage redirectTo={redirect} />;
}

export const Route = createFileRoute("/accept-legal")({
  component: AcceptLegalRoute,
  validateSearch: (search: Record<string, unknown>): AcceptLegalSearch => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
});
