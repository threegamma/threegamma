import { createFileRoute } from "@tanstack/react-router";
import { FriendsPage } from "@/components/FriendsPage";

function Friends() {
  return <FriendsPage />;
}

export const Route = createFileRoute("/_app/friends")({
  component: Friends,
});
