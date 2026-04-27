import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/studio")({
  beforeLoad: ({ location }) => {
    const newPath = location.pathname.replace(/^\/studio\/?/, "/") || "/";
    throw redirect({ to: newPath, replace: true });
  },
  component: Outlet,
});
