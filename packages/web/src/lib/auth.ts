import type { Auth } from "@fifth-door/api";
import {
  anonymousClient,
  customSessionClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { getApiUrl, getFrontendUrl, isHttps } from "@/lib/env";

export const authClient = createAuthClient({
  baseURL: `${getApiUrl()}/api/auth`,

  // Infer custom fields from backend
  plugins: [
    anonymousClient(),
    customSessionClient<Auth>(),
    inferAdditionalFields({
      user: {
        admin: {
          type: "boolean",
          required: false,
        },
        authProvider: {
          type: "string",
          required: false,
        },
        username: {
          type: "string",
          required: false,
        },
        avatarUrl: {
          type: "string",
          required: false,
        },
        isAnonymous: {
          type: "boolean",
          required: false,
        },
        source: {
          type: "string",
          required: false,
        },
        tosAcceptedVersion: {
          type: "string",
          required: false,
        },
        privacyPolicyAcceptedVersion: {
          type: "string",
          required: false,
        },
        needsLegalAcceptance: {
          type: "boolean",
          required: false,
        },
      },
    }),
  ],

  // Configure session management
  session: {
    cookieName: "better-auth.session",
    cookieAttributes: {
      sameSite: isHttps() ? "none" : "lax",
      secure: isHttps(),
      httpOnly: false,
    },
  },
});

export const { signIn, signUp, signOut, useSession, getSession, $Infer } = authClient;

// Google OAuth sign-in
export const signInWithGoogle = (redirectTo?: string, utmSource?: string | null) => {
  const callbackURL = redirectTo
    ? `${getFrontendUrl()}/?redirect=${encodeURIComponent(redirectTo)}`
    : getFrontendUrl();

  return authClient.signIn.social({
    provider: "google",
    callbackURL,
    additionalData: utmSource ? { source: utmSource } : undefined,
  });
};

export type Session = typeof $Infer.Session.session;
export type User = typeof $Infer.Session.user;

/**
 * Check if a user has admin privileges
 */
export function isAdmin(user: User | null | undefined): boolean {
  return user?.admin === true;
}

/**
 * Hook that returns whether the current user is an admin.
 */
export function useIsAdmin(): boolean {
  const { data: session } = useSession();
  return isAdmin(session?.user);
}
