import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/sessions/$id/")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/sessions/$id/$tab",
      params: { id: params.id, tab: "chat" },
      replace: true,
    });
  },
});
