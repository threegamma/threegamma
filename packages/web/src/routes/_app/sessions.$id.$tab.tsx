import { createFileRoute } from "@tanstack/react-router";
import { StudioMode } from "@/components/loom-app";
import type { ViewMode } from "@/components/loom-app/studio/types";

function SessionTabRoute() {
  const { id, tab } = Route.useParams();
  const sessionId = id === "new" ? undefined : id;
  const view = tab as ViewMode;
  return <StudioMode sessionId={sessionId} view={view} />;
}

export const Route = createFileRoute("/_app/sessions/$id/$tab")({
  component: SessionTabRoute,
});
