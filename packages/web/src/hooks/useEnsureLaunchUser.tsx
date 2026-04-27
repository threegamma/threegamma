import { useCallback, useRef, useState } from "react";
import { authClient, useSession } from "@/lib/auth";
import { hasLaunchUserLimitBlock } from "@/lib/launchUserLimit";

interface EnsureLaunchUserResult {
  ensureLaunchUser: () => Promise<boolean>;
  isCreating: boolean;
  error: string | null;
  clearError: () => void;
}

/**
 * Hook to ensure the current user is a launch user.
 * If no session exists, creates a launch user via Better Auth's anonymous flow.
 * The server-side database hook automatically converts anonymous users to launch users.
 * Returns true if successful, false otherwise.
 */
export function useEnsureLaunchUser(): EnsureLaunchUserResult {
  const { data: session } = useSession();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creationAttemptedRef = useRef(false);

  const ensureLaunchUser = useCallback(async (): Promise<boolean> => {
    if (session?.user) {
      return true;
    }

    if (hasLaunchUserLimitBlock()) {
      return false;
    }

    if (creationAttemptedRef.current || isCreating) {
      return false;
    }

    creationAttemptedRef.current = true;
    setIsCreating(true);
    setError(null);

    try {
      const result = await authClient.signIn.anonymous();
      if (!result?.data?.user) {
        throw new Error("Failed to create user");
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create user";
      setError(message);
      return false;
    } finally {
      setIsCreating(false);
      creationAttemptedRef.current = false;
    }
  }, [session?.user, isCreating]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    ensureLaunchUser,
    isCreating,
    error,
    clearError,
  };
}
