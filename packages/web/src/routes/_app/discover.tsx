import { createFileRoute, Outlet } from "@tanstack/react-router";
import { DiscoverMode } from "@/components/loom-app/DiscoverMode";

export const Route = createFileRoute("/_app/discover")({
  component: function DiscoverRoute() {
    return (
      <>
        <DiscoverMode />
        <Outlet />
      </>
    );
  },
});
