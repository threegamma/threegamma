import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/components/ProfilePage";

function Profile() {
  return <ProfilePage />;
}

export const Route = createFileRoute("/_app/profile")({
  component: Profile,
});
