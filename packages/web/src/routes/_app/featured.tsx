import { createFileRoute } from "@tanstack/react-router";
import { FeaturedMode } from "@/components/loom-app/FeaturedMode";

export const Route = createFileRoute("/_app/featured")({
  component: FeaturedMode,
});
