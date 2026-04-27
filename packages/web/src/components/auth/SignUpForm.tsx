import { Link, useNavigate } from "@tanstack/react-router";
import { Dices } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { orpcClient } from "@/lib/api";
import { clearStoredSource, getStoredSource } from "@/lib/attribution";
import { signInWithGoogle, useSession } from "@/lib/auth";
import { captureEvent, identifyUser } from "@/lib/posthog";
import { LegalConsentCheckbox } from "./LegalConsentCheckbox";

interface GoogleIconProps {
  className?: string;
}

function GoogleIcon({ className }: GoogleIconProps) {
  return <img src="/google-g-logo.svg" alt="Google" className={className} aria-hidden="true" />;
}

interface SignUpFormProps {
  redirectTo?: string;
}

export function SignUpForm({ redirectTo = "/" }: SignUpFormProps) {
  const { data: session } = useSession();
  const launchUser = session?.user?.authProvider === "launch";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingUsername, setIsGeneratingUsername] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    if (!legalAccepted) {
      setError("Please agree to the Terms of Service and Privacy Policy to continue.");
      setIsLoading(false);
      return;
    }

    if (launchUser) {
      try {
        captureEvent("signup_initiated", {
          auth_method: "pending_signup",
          source: getStoredSource(),
        });
        const result = await orpcClient.auth.startPendingSignup({ email });
        navigate({ to: "/verify-email", search: { email, message: result.message } });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Failed to start sign up";
        setError(errorMessage);
        console.error("Email claim error:", err);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      setIsLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      setIsLoading(false);
      return;
    }

    if (!username) {
      setError("Username is required");
      setIsLoading(false);
      return;
    }

    if (username.length < 3 || username.length > 20) {
      setError("Username must be between 3 and 20 characters");
      setIsLoading(false);
      return;
    }

    captureEvent("signup_initiated", {
      auth_method: "email",
      source: getStoredSource(),
    });

    try {
      const result = await orpcClient.auth.signUp({
        name,
        email,
        password,
        username,
        source: getStoredSource(),
      });

      // Immediately identify the user to merge anonymous events
      // This must happen BEFORE navigation so the anonymous distinct_id is linked
      await identifyUser({
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
      });

      clearStoredSource();

      if (result.user.emailVerified) {
        window.location.assign(redirectTo);
      } else {
        navigate({ to: "/verify-email", search: { email } });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Sign up failed";
      setError(errorMessage);
      console.error("Sign up error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateUsername = async () => {
    setIsGeneratingUsername(true);
    setUsernameError(null);

    try {
      const result = await orpcClient.user.generateRandomUsername();
      setUsername(result.username);
    } catch (err) {
      setUsernameError("Failed to generate username");
      console.error("Username generation error:", err);
    } finally {
      setIsGeneratingUsername(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle>Create Account</CardTitle>
            <CardDescription>
              {launchUser
                ? "Confirm your email first, then finish creating your account"
                : "Sign up to get started with Fifth Door"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <LegalConsentCheckbox
                id="signup-legal-consent"
                checked={legalAccepted}
                onCheckedChange={setLegalAccepted}
              />

              {!launchUser && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full text-black"
                    disabled={!legalAccepted}
                    onClick={() => {
                      captureEvent("signup_initiated", {
                        auth_method: "google",
                        source: getStoredSource(),
                      });
                      signInWithGoogle(redirectTo, getStoredSource());
                    }}
                  >
                    <GoogleIcon className="w-5 h-5 mr-2" />
                    Continue with Google
                  </Button>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2 text-muted-foreground">
                        Or continue with email
                      </span>
                    </div>
                  </div>
                </>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!launchUser && (
                  <>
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
                          <Dices
                            className={`h-4 w-4 ${isGeneratingUsername ? "animate-spin" : ""}`}
                          />
                        </Button>
                      </div>
                      {usernameError && <div className="text-xs text-red-600">{usernameError}</div>}
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="Enter your email"
                  />
                </div>

                {!launchUser && (
                  <>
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
                  </>
                )}

                {error && (
                  <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>
                )}

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading
                    ? launchUser
                      ? "Sending email..."
                      : "Creating account..."
                    : launchUser
                      ? "Send Verification Link"
                      : "Create Account"}
                </Button>
              </form>

              <div className="text-center text-sm">
                <span className="text-muted-foreground">Already have an account? </span>
                <Link
                  to="/sign-in"
                  search={{ redirect: redirectTo }}
                  className="text-primary hover:underline font-medium"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
