import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { SignInForm } from "@/components/auth/SignInForm";
import { LoadingState } from "@/components/ui/loading-state";
import { useSession } from "@/lib/auth";
import { captureEvent } from "@/lib/posthog";
import { getPostAuthRedirect, isLaunchUser } from "@/lib/routeConfig";

interface SignInSearch {
  redirect?: string;
}

function SignInPage() {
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
      captureEvent("signin_page_viewed", { is_launch_user: isLaunch });
    }
  }, [isPending, session, isLaunch]);

  if (isPending) {
    return <LoadingState message="Checking authentication..." />;
  }

  if (session?.user && !isLaunch) {
    return <LoadingState message="Redirecting..." />;
  }

  return <SignInForm redirectTo={getPostAuthRedirect(redirect)} />;
}

export const Route = createFileRoute("/sign-in")({
  component: SignInPage,
  validateSearch: (search: Record<string, unknown>): SignInSearch => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
});
