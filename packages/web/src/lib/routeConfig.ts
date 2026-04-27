/**
 * Route type determines authentication behavior:
 * - public: No auth required, anyone can access
 * - launch-creating: Creates launch user if no session, allows both user types
 * - launch-allowed: Allows launch users but doesn't auto-create them
 * - protected: Requires non-launch user, redirects launch users to sign-in
 */
export type RouteType = "public" | "launch-creating" | "launch-allowed" | "protected";

interface RouteConfig {
  pattern: string;
  type: RouteType;
}

/**
 * Route configuration ordered by specificity (more specific patterns first).
 * The matcher returns the first matching pattern's type.
 *
 * NOTE: "/" is handled specially in getRouteType() as an exact match.
 * Do NOT add "/" here - it would match everything via startsWith.
 */
const ROUTE_CONFIG: RouteConfig[] = [
  // Auth pages - public, no auth needed
  { pattern: "/sign-in", type: "public" },
  { pattern: "/sign-up", type: "public" },
  { pattern: "/complete-signup", type: "public" },
  { pattern: "/accept-legal", type: "public" },
  { pattern: "/tos", type: "public" },
  { pattern: "/privacy", type: "public" },
  { pattern: "/verify-email", type: "public" },
  { pattern: "/authentication-error", type: "public" },
  { pattern: "/forgot-password", type: "public" },
  { pattern: "/reset-password", type: "public" },

  // Preview routes - public, used for iframe embedding (no auth needed; content arrives via postMessage)
  { pattern: "/preview/", type: "public" },

  // Create flow - public, auth gate happens at launch
  { pattern: "/create", type: "public" },
  // Guest play routes - public, no auth needed to browse or view game start screens
  { pattern: "/discover", type: "public" },
  { pattern: "/play/", type: "public" },

  // Match viewing - launch users can view their own matches
  { pattern: "/matches/", type: "launch-allowed" },

  // Everything else defaults to protected (handled by getRouteType)
];

/**
 * Routes allowed on beta subdomain (game.fifthdoor.com)
 */
const BETA_ALLOWED_PATTERNS = ["/launch"];

/**
 * Get the route type for a given pathname.
 * Returns "protected" as default if no pattern matches.
 */
export function getRouteType(pathname: string): RouteType {
  // Root is protected (studio)
  if (pathname === "/") {
    return "protected";
  }

  for (const config of ROUTE_CONFIG) {
    if (config.pattern === pathname || pathname.startsWith(config.pattern)) {
      return config.type;
    }
  }

  // Default to protected for unmatched routes
  return "protected";
}

/**
 * Check if a route is allowed on beta subdomain
 */
export function isAllowedOnBeta(pathname: string): boolean {
  return BETA_ALLOWED_PATTERNS.some((pattern) => pathname.startsWith(pattern));
}

/**
 * Check if user is a launch/anonymous user
 */
export function isLaunchUser(
  user: {
    isAnonymous?: boolean | null;
    authProvider?: string | null;
  } | null,
): boolean {
  if (!user) return false;
  return user.isAnonymous === true || user.authProvider === "launch";
}

/**
 * Get redirect URL after sign-in/sign-up.
 */
export function getPostAuthRedirect(requestedRedirect: string | undefined): string {
  const fallbackRedirect = "/sessions";
  if (!requestedRedirect) return fallbackRedirect;
  if (!requestedRedirect.startsWith("/") || requestedRedirect.startsWith("//")) {
    return fallbackRedirect;
  }
  const hasControlCharacters = Array.from(requestedRedirect).some((character) => {
    return character.charCodeAt(0) < 32;
  });
  if (hasControlCharacters) {
    return fallbackRedirect;
  }

  try {
    const normalized = new URL(requestedRedirect, "https://fifthdoor.com");
    if (normalized.origin !== "https://fifthdoor.com") {
      return fallbackRedirect;
    }
    return `${normalized.pathname}${normalized.search}${normalized.hash}`;
  } catch {
    return fallbackRedirect;
  }
}
