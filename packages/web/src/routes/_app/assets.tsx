import { createFileRoute } from "@tanstack/react-router";
import { AssetsMode } from "@/components/loom-app/AssetsMode";

export const Route = createFileRoute("/_app/assets")({
  component: AssetsMode,
});
