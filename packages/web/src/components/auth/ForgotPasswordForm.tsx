import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { orpc } from "@/lib/api";

interface ForgotPasswordFormProps {
  redirectTo?: string;
}

export function ForgotPasswordForm({ redirectTo = "/sign-in" }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const requestPasswordResetMutation = useMutation(
    orpc.auth.requestPasswordReset.mutationOptions({
      onSuccess: (result) => {
        if (result.success) {
          setSuccess(true);
          // Redirect to sign-in after 3 seconds
          setTimeout(() => {
            navigate({ to: redirectTo });
          }, 3000);
        } else {
          setError(result.message);
        }
      },
      onError: (err) => {
        setError("An unexpected error occurred");
        console.error("Forgot password error:", err);
      },
    }),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    requestPasswordResetMutation.mutate({
      email,
    });
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">Fifth Door</h1>
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Check Your Email</CardTitle>
              <CardDescription>We've sent you a password reset link</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center text-sm text-green-600 bg-green-50 p-4 rounded-md">
                If an account with that email exists, a password reset link has been sent to {email}
                .
              </div>
              <div className="text-center text-sm text-gray-600">
                You'll be redirected to the sign-in page in a few seconds...
              </div>
              <Button
                onClick={() => navigate({ to: redirectTo })}
                variant="outline"
                className="w-full"
              >
                Back to Sign In
              </Button>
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
            <CardTitle className="text-2xl">Forgot Password</CardTitle>
            <CardDescription>
              Enter your email address and we'll send you a link to reset your password
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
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

              {error && (
                <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={requestPasswordResetMutation.isPending}
              >
                {requestPasswordResetMutation.isPending ? "Sending..." : "Send Reset Link"}
              </Button>
            </form>

            <div className="text-center text-sm">
              <span className="text-gray-600">Remember your password? </span>
              <Link to="/sign-in" className="text-primary hover:underline font-medium">
                Sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
