import { createFileRoute, Link } from "@tanstack/react-router";
import { Dices } from "lucide-react";
import { useEffect, useState } from "react";
import { LegalConsentCheckbox } from "@/components/auth/LegalConsentCheckbox";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingState } from "@/components/ui/loading-state";
import { orpcClient } from "@/lib/api";
import { clearStoredSource, getStoredSource } from "@/lib/attribution";
import { hasPendingStudioInit } from "@/stores/studioInitStore";

interface CompleteSignUpSearch {
  token?: string;
}

function CompleteSignUpPage() {
  const { token } = Route.useSearch();
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingUsername, setIsGeneratingUsername] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "invalid" | "success">("loading");

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      setError("Invalid or expired sign-up link");
      return;
    }

    const loadClaim = async () => {
      try {
        const pendingSignup = await orpcClient.auth.getPendingSignup({ token });
        if (!pendingSignup) {
          setStatus("invalid");
          setError("Invalid or expired sign-up link");
          return;
        }

        setEmail(pendingSignup.email);
        setStatus("ready");
      } catch (err) {
        console.error("Failed to load pending signup:", err);
        setStatus("invalid");
        setError("Invalid or expired sign-up link");
      }
    };

    loadClaim();
  }, [token]);

  const handleGenerateUsername = async () => {
    setIsGeneratingUsername(true);
    setError(null);

    try {
      const result = await orpcClient.user.generateRandomUsername();
      setUsername(result.username);
    } catch (err) {
      console.error("Username generation error:", err);
      setError("Failed to generate username");
    } finally {
      setIsGeneratingUsername(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Invalid or expired sign-up link");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (!legalAccepted) {
      setError("Please agree to the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await orpcClient.auth.completePendingSignup({
        token,
        name,
        password,
        username,
        source: getStoredSource(),
      });
      clearStoredSource();
      setStatus("success");
      setTimeout(() => {
        if (hasPendingStudioInit()) {
          window.location.assign("/sessions/new/chat");
        } else {
          window.location.assign("/sign-in");
        }
      }, 1500);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to complete sign up";
      console.error("Complete sign up error:", err);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (status === "loading") {
    return <LoadingState message="Loading sign-up details..." />;
  }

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
                  <h2 className="text-2xl font-bold">Account created</h2>
                  <p className="text-muted-foreground">Redirecting...</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (status === "invalid") {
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
                  <h2 className="text-2xl font-bold">Link unavailable</h2>
                  <p className="text-muted-foreground">{error}</p>
                </div>
                <Link
                  to="/sign-up"
                  className="inline-block text-primary hover:underline text-sm font-medium"
                >
                  Back to sign up
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle>Finish Creating Your Account</CardTitle>
            <CardDescription>{email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <LegalConsentCheckbox
                id="complete-signup-legal-consent"
                checked={legalAccepted}
                onCheckedChange={setLegalAccepted}
              />

              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Enter your name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="flex gap-2">
                  <Input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="3-20 characters"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleGenerateUsername}
                    disabled={isGeneratingUsername}
                    title="Generate random username"
                  >
                    <Dices className={`h-4 w-4 ${isGeneratingUsername ? "animate-spin" : ""}`} />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="At least 8 characters"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Re-enter your password"
                />
              </div>

              {error && (
                <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? "Creating account..." : "Complete Sign Up"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/complete-signup")({
  component: CompleteSignUpPage,
  validateSearch: (search: Record<string, unknown>): CompleteSignUpSearch => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
});
