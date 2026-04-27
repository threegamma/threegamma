import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { LoadingState } from "@/components/ui/loading-state";
import { useSession } from "@/lib/auth";
import { captureEvent } from "@/lib/posthog";
import { getPostAuthRedirect, isLaunchUser } from "@/lib/routeConfig";

interface SignUpSearch {
  redirect?: string;
}

function SignUpPage() {
  const navigate = useNavigate();
  const { data: session, isPending } = useSession();
  const { redirect } = Route.useSearch();
  const isLaunch = isLaunchUser(session?.user ?? null);

  useEffect(() => {
    if (!isPending && session?.user && !isLaunch) {
      if (session.user.needsLegalAcceptance === true) {
        navigate({
          to: "/accept-legal",
          search: { redirect: getPostAuthRedirect(redirect) },
        });
      } else {
        navigate({ to: getPostAuthRedirect(redirect) });
      }
    }
  }, [session, isPending, navigate, redirect, isLaunch]);

  useEffect(() => {
    if (!isPending && (!session?.user || isLaunch)) {
      captureEvent("signup_page_viewed", { is_launch_user: isLaunch });
    }
  }, [isPending, session, isLaunch]);

  if (isPending) {
    return <LoadingState message="Checking authentication..." />;
  }

  if (session?.user && !isLaunch) {
    return <LoadingState message="Redirecting..." />;
  }

  return <SignUpForm redirectTo={getPostAuthRedirect(redirect)} />;
}

export const Route = createFileRoute("/sign-up")({
  component: SignUpPage,
  validateSearch: (search: Record<string, unknown>): SignUpSearch => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
});
