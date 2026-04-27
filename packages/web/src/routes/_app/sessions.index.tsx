import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { SessionsListPage } from "@/components/SessionsListPage";

const legacySearch = z.object({ sessionId: z.number().optional() });

export const Route = createFileRoute("/_app/sessions/")({
  validateSearch: legacySearch,
  beforeLoad: ({ search }) => {
    if (search.sessionId) {
      throw redirect({
        to: "/sessions/$id/$tab",
        params: { id: String(search.sessionId), tab: "chat" },
        replace: true,
      });
    }
  },
  component: SessionsListPage,
});
