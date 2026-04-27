import { useEffect } from "react";
import { useSession } from "@/lib/auth";
import { identifyUser, resetUser } from "@/lib/posthog";

export function usePostHog() {
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) return;

    if (session?.user) {
      // User is logged in - identify them (async but we don't need to wait)
      // PostHog will automatically merge anonymous events from this browser session
      void identifyUser({
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
      });
    } else {
      // User is not logged in - reset PostHog
      resetUser();
    }
  }, [session, isPending]);

  return {
    isIdentified: !!session?.user,
    userId: session?.user?.id,
  };
}
