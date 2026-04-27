import type { QueryClient } from "@tanstack/react-query";
import { createRootRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { SignInModal } from "@/components/auth/SignInModal";
import { CookieBanner } from "@/components/CookieBanner";
import { ErrorPage } from "@/components/ErrorPage";
import { AppContainer } from "@/components/loom-app";
import { NotFoundPage } from "@/components/NotFoundPage";
import { Toaster } from "@/components/ui/sonner";
import { AuthModalProvider } from "@/contexts/AuthModalContext";
import { usePostHog } from "@/hooks/usePostHog";
import { captureAttribution } from "@/lib/attribution";
import { getRouteType } from "@/lib/routeConfig";

// Declare router context type for type safety across all routes
interface RouterContext {
  queryClient: QueryClient;
}

declare module "@tanstack/react-router" {
  interface Register {
    routerContext: RouterContext;
  }
}

// Separate component so the hook is never called for preview routes
function PostHogInitializer() {
  usePostHog();
  return null;
}

function AttributionCapture() {
  useEffect(() => {
    captureAttribution();
  }, []);
  return null;
}

function RootComponent() {
  const location = useLocation();

  const pathname = location.pathname;
  const routeType = getRouteType(pathname);
  const isPreview = pathname.startsWith("/preview/");
  const isCreate = pathname === "/create";
  const isLegalPage = pathname === "/tos" || pathname === "/privacy";

  // Always render the same tree structure to avoid unmount/remount issues during navigation.
  // AuthGuard handles public routes as a pass-through.
  return (
    <AuthModalProvider>
      <AttributionCapture />
      {!isPreview && <PostHogInitializer />}
      <AuthGuard routeType={routeType}>
        {isCreate || isLegalPage ? (
          <Outlet />
        ) : (
          <AppContainer>
            <Outlet />
          </AppContainer>
        )}
        <Toaster />
      </AuthGuard>
      <SignInModal />
      {!isPreview && <CookieBanner />}
    </AuthModalProvider>
  );
}

export const Route = createRootRoute({
  component: RootComponent,
  errorComponent: ErrorPage,
  notFoundComponent: NotFoundPage,
});
