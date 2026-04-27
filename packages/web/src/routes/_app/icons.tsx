import { createFileRoute } from "@tanstack/react-router";
import { IconsMode } from "@/components/loom-app/IconsMode";

export const Route = createFileRoute("/_app/icons")({
  component: IconsMode,
});
