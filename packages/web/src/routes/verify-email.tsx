import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingState } from "@/components/ui/loading-state";
import { orpcClient } from "@/lib/api";
import { hasPendingStudioInit } from "@/stores/studioInitStore";

interface VerifyEmailSearch {
  email?: string;
  message?: string;
  token?: string;
}

function VerifyEmailPage() {
  const { email, message, token } = Route.useSearch();
  const navigate = useNavigate();
  const [status, setStatus] = useState<"verifying" | "success" | "error" | "waiting">(
    token ? "verifying" : "waiting",
  );
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    if (!token) return;

    const verifyEmail = async () => {
      try {
        const result = await orpcClient.auth.verifyEmail({
          token,
        });

        if (result.success) {
          setStatus("success");

          setTimeout(() => {
            const redirect = hasPendingStudioInit() ? "/sessions/new/chat" : undefined;
            navigate({ to: "/sign-in", search: redirect ? { redirect } : undefined });
          }, 1000);
        } else {
          setStatus("error");
          setErrorMessage(result.message || "Invalid or expired verification link");
        }
      } catch (err) {
        console.error("Verification error:", err);
        setStatus("error");
        setErrorMessage("Failed to verify email. Please try again.");
      }
    };

    verifyEmail();
  }, [token, navigate]);

  // Waiting for email to be clicked
  if (status === "waiting") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle>Check your email</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 text-center py-6">
                <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-green-600"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <title>Email icon</title>
                    <path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>

                <div className="space-y-3">
                  <p className="text-muted-foreground">We've sent a verification link to:</p>
                  {email && <p className="font-medium text-lg">{email}</p>}
                </div>

                <div className="space-y-2 text-sm text-muted-foreground pt-4">
                  <p>
                    {message || "Click the link in the email to verify your account and sign in."}
                  </p>
                  <p>Can't find it? Check your spam folder.</p>
                </div>

                <div className="pt-6 space-y-3">
                  <Link
                    to="/sign-in"
                    className="inline-block text-primary hover:underline text-sm font-medium"
                  >
                    Back to sign in
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Verifying
  if (status === "verifying") {
    return <LoadingState message="Verifying your email..." />;
  }

  // Success
  if (status === "success") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
          </div>

          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4 text-center py-6">
                <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-green-600"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <title>Success checkmark</title>
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>

                <div className="space-y-2">
                  <h2 className="text-2xl font-bold">Email verified!</h2>
                  <p className="text-muted-foreground">
                    Your email has been verified. Redirecting...
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Error
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div className="space-y-4 text-center py-6">
              <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-red-600"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <title>Error icon</title>
                  <path d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold">Verification failed</h2>
                <p className="text-muted-foreground">{errorMessage}</p>
              </div>

              <div className="pt-4">
                <Link
                  to="/sign-in"
                  className="inline-block text-primary hover:underline text-sm font-medium"
                >
                  Back to sign in
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/verify-email")({
  component: VerifyEmailPage,
  validateSearch: (search: Record<string, unknown>): VerifyEmailSearch => {
    return {
      email: typeof search.email === "string" ? search.email : undefined,
      message: typeof search.message === "string" ? search.message : undefined,
      token: typeof search.token === "string" ? search.token : undefined,
    };
  },
});
