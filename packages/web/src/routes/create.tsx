import { createFileRoute } from "@tanstack/react-router";
import { CreateQuickstartPage } from "@/components/loom-app/create/CreateQuickstartPage";

function CreateRoute() {
  return (
    <div className="flex grow min-h-0">
      <CreateQuickstartPage />
    </div>
  );
}

export const Route = createFileRoute("/create")({
  component: CreateRoute,
});
