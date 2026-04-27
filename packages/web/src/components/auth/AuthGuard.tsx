import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/ui/loading-state";
import { useEnsureLaunchUser } from "@/hooks/useEnsureLaunchUser";
import { useSession } from "@/lib/auth";
import { hasLaunchUserLimitBlock } from "@/lib/launchUserLimit";
import { isAllowedOnBeta, isLaunchUser, type RouteType } from "@/lib/routeConfig";

interface AuthGuardProps {
  children: React.ReactNode;
  redirectTo?: string;
  routeType: RouteType;
}

function isBetaSubdomain(): boolean {
  return window.location.hostname === "game.fifthdoor.com";
}

/**
 * Determines if a route type allows launch/anonymous users
 */
function routeAllowsLaunchUsers(routeType: RouteType): boolean {
  return routeType === "launch-creating" || routeType === "launch-allowed";
}

/**
 * Determines if a route type requires authentication
 */
function routeRequiresAuth(routeType: RouteType): boolean {
  return routeType !== "public";
}

export function AuthGuard({ children, redirectTo = "/sign-in", routeType }: AuthGuardProps) {
  const { data: session, isPending: isSessionPending } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;
  const pathWithSearch = `${pathname}${window.location.search}`;

  const {
    ensureLaunchUser,
    isCreating: isCreatingLaunchUser,
    error: launchUserError,
    clearError,
  } = useEnsureLaunchUser();
  const creationAttemptedRef = useRef(false);

  // User state
  const isBeta = isBetaSubdomain();
  const isLaunch = isLaunchUser(session?.user ?? null);
  const hasSession = !!session?.user;
  const isPublicRoute = routeType === "public";
  const needsLegalAcceptance =
    hasSession && !isLaunch && session?.user.needsLegalAcceptance === true;

  // Handle launch user creation for launch-creating routes
  useEffect(() => {
    // Skip for public routes
    if (isPublicRoute) return;

    async function createLaunchUser() {
      if (
        routeType === "launch-creating" &&
        !isSessionPending &&
        !hasSession &&
        !hasLaunchUserLimitBlock() &&
        !isCreatingLaunchUser &&
        !creationAttemptedRef.current
      ) {
        creationAttemptedRef.current = true;
        await ensureLaunchUser();
      }
    }

    void createLaunchUser();
  }, [
    routeType,
    isSessionPending,
    hasSession,
    isCreatingLaunchUser,
    ensureLaunchUser,
    isPublicRoute,
  ]);

  // Handle redirects
  useEffect(() => {
    // Skip for public routes
    if (isPublicRoute) return;

    // Don't redirect while loading or creating launch user
    if (isSessionPending || isCreatingLaunchUser) return;

    // Beta subdomain redirect
    if (isBeta && !isAllowedOnBeta(pathname)) {
      window.location.href = "https://fifthdoor.com";
      return;
    }

    if (needsLegalAcceptance && pathname !== "/accept-legal") {
      navigate({
        to: "/accept-legal",
        search: { redirect: pathWithSearch },
        replace: true,
      });
      return;
    }

    // Launch user on protected route - redirect to sign-in
    if (isLaunch && !routeAllowsLaunchUsers(routeType)) {
      navigate({
        to: redirectTo,
        replace: true,
      });
      return;
    }

    // Not authenticated and route requires auth (but not launch-creating since we handle that above)
    if (!hasSession && routeRequiresAuth(routeType) && routeType !== "launch-creating") {
      const currentPath = window.location.pathname + window.location.search;
      navigate({
        to: redirectTo,
        search: currentPath !== "/" ? { redirect: currentPath } : undefined,
        replace: true,
      });
      return;
    }
  }, [
    isSessionPending,
    isCreatingLaunchUser,
    isBeta,
    pathname,
    isLaunch,
    routeType,
    hasSession,
    needsLegalAcceptance,
    redirectTo,
    navigate,
    isPublicRoute,
    pathWithSearch,
  ]);

  // Public routes pass through immediately - no auth checks needed
  if (isPublicRoute) {
    return <>{children}</>;
  }

  // Loading states
  if (isSessionPending) {
    return <LoadingState message="Checking authentication..." />;
  }

  if (isCreatingLaunchUser) {
    return <LoadingState message="Setting up..." />;
  }

  // Error state for launch user creation
  if (launchUserError && routeType === "launch-creating") {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Error</h1>
          <p className="text-gray-600 mb-4">{launchUserError}</p>
          <Button
            type="button"
            variant="default"
            onClick={() => {
              creationAttemptedRef.current = false;
              clearError();
            }}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Redirect states - show loading while redirect happens
  if (isBeta && !isAllowedOnBeta(pathname)) {
    return <LoadingState message="Redirecting..." />;
  }

  if (needsLegalAcceptance && pathname !== "/accept-legal") {
    return <LoadingState message="Redirecting..." />;
  }

  if (isLaunch && !routeAllowsLaunchUsers(routeType)) {
    return <LoadingState message="Redirecting..." />;
  }

  if (!hasSession && routeRequiresAuth(routeType) && routeType !== "launch-creating") {
    return <LoadingState message="Redirecting..." />;
  }

  // All checks passed - allow access
  return <>{children}</>;
}
