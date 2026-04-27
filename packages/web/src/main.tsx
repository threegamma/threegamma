import { initSentry } from "@/lib/sentry";

initSentry();

import "@/styles/milkdown-overrides.css";
import "@milkdown/crepe/theme/common/style.css";
import "@milkdown/crepe/theme/frame.css";
import "./index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

// Import the generated route tree
import { routeTree } from "./routeTree.gen";

// Create a QueryClient instance - error handling is done at the oRPC interceptor level
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false, // Don't retry - show errors immediately with request ID
      refetchOnWindowFocus: false, // Don't refetch when window gains focus
    },
  },
});

// Create a new router instance with queryClient in context
const router = createRouter({
  routeTree,
  context: {
    queryClient,
  },
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <RouterProvider router={router} />
  </QueryClientProvider>,
);
