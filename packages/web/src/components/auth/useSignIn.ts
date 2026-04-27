import { useCallback, useState } from "react";
import { getStoredSource } from "@/lib/attribution";
import { signIn, signInWithGoogle } from "@/lib/auth";
import { captureEvent, identifyUser } from "@/lib/posthog";

interface UseSignInOptions {
  onSuccess: () => void;
  analyticsSource?: string;
}

interface UseSignInResult {
  email: string;
  setEmail: (email: string) => void;
  password: string;
  setPassword: (password: string) => void;
  isLoading: boolean;
  error: string | null;
  showResendButton: boolean;
  isResendingEmail: boolean;
  resendSuccess: boolean;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  handleResendEmail: () => Promise<void>;
  handleGoogleSignIn: (redirectTo: string) => void;
  resetState: () => void;
}

export function useSignIn({ onSuccess, analyticsSource }: UseSignInOptions): UseSignInResult {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [showResendButton, setShowResendButton] = useState(false);

  const analyticsProps = analyticsSource ? { source: analyticsSource } : {};

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setIsLoading(true);
      setError(null);
      setResendSuccess(false);
      setShowResendButton(false);

      captureEvent("signin_initiated", { auth_method: "email", ...analyticsProps });

      try {
        const result = await signIn.email({ email, password });

        if (result.error) {
          const errorMessage = result.error.message || "Authentication failed";

          if (
            errorMessage.toLowerCase().includes("verify") ||
            errorMessage.toLowerCase().includes("verification") ||
            errorMessage.toLowerCase().includes("email not verified")
          ) {
            setError(
              "Please verify your email address before signing in. Check your inbox for the verification link.",
            );
            setShowResendButton(true);
          } else {
            setError(errorMessage);
          }
        } else {
          if (result.data?.user) {
            await identifyUser({
              id: result.data.user.id,
              email: result.data.user.email,
              name: result.data.user.name,
            });
          }
          onSuccess();
        }
      } catch (err) {
        setError("An unexpected error occurred");
        console.error("Sign in error:", err);
      } finally {
        setIsLoading(false);
      }
    },
    [email, password, onSuccess, analyticsProps],
  );

  const handleResendEmail = useCallback(async () => {
    if (!email) {
      setError("Please enter your email address");
      return;
    }

    setIsResendingEmail(true);
    setResendSuccess(false);

    try {
      const { orpcClient } = await import("@/lib/api");
      const result = await orpcClient.auth.resendVerificationEmail({ email });

      if (result.success) {
        setResendSuccess(true);
        setError(null);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError("Failed to resend verification email");
      console.error("Resend email error:", err);
    } finally {
      setIsResendingEmail(false);
    }
  }, [email]);

  const handleGoogleSignIn = useCallback(
    (redirectTo: string) => {
      captureEvent("signin_initiated", { auth_method: "google", ...analyticsProps });
      signInWithGoogle(redirectTo, getStoredSource());
    },
    [analyticsProps],
  );

  const resetState = useCallback(() => {
    setEmail("");
    setPassword("");
    setError(null);
    setResendSuccess(false);
    setShowResendButton(false);
  }, []);

  return {
    email,
    setEmail,
    password,
    setPassword,
    isLoading,
    error,
    showResendButton,
    isResendingEmail,
    resendSuccess,
    handleSubmit,
    handleResendEmail,
    handleGoogleSignIn,
    resetState,
  };
}
