import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { getSession, isAdmin } from "@/lib/auth";

function AdminLayout() {
  return (
    <div className="flex h-full flex-1 flex-col overflow-y-auto md:min-h-full">
      <Outlet />
    </div>
  );
}

export const Route = createFileRoute("/admin")({
  beforeLoad: async () => {
    const session = await getSession();

    if (!isAdmin(session.data?.user)) {
      throw redirect({ to: "/discover", replace: true });
    }
  },
  component: AdminLayout,
});
