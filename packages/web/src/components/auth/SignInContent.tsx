import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignIn } from "./useSignIn";

function GoogleIcon({ className }: { className?: string }) {
  return <img src="/google-g-logo.svg" alt="Google" className={className} aria-hidden="true" />;
}

interface SignInContentProps {
  redirectTo: string;
  onSuccess: () => void;
  onNavigateAway?: () => void;
  analyticsSource?: string;
  inputIdPrefix?: string;
  dividerBgClass?: string;
}

export function SignInContent({
  redirectTo,
  onSuccess,
  onNavigateAway,
  analyticsSource,
  inputIdPrefix = "",
  dividerBgClass = "bg-white",
}: SignInContentProps) {
  const {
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
  } = useSignIn({ onSuccess, analyticsSource });

  const emailId = inputIdPrefix ? `${inputIdPrefix}-email` : "email";
  const passwordId = inputIdPrefix ? `${inputIdPrefix}-password` : "password";

  return (
    <div className="space-y-6">
      <Button
        type="button"
        variant="outline"
        className="w-full text-black"
        onClick={() => handleGoogleSignIn(redirectTo)}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className={`${dividerBgClass} px-2 text-muted-foreground`}>
            Or continue with email
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={emailId}>Email</Label>
          <Input
            id={emailId}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="Enter your email"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={passwordId}>Password</Label>
          <Input
            id={passwordId}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Enter your password"
          />
        </div>

        {error && (
          <div className="space-y-2">
            <div className="text-sm text-red-600 bg-red-50 p-3 rounded-md">{error}</div>
            {showResendButton && (
              <Button
                type="button"
                variant="link"
                onClick={handleResendEmail}
                disabled={isResendingEmail}
                className="h-auto p-0 text-sm font-medium disabled:opacity-50"
              >
                {isResendingEmail ? "Sending..." : "Resend verification email"}
              </Button>
            )}
          </div>
        )}

        {resendSuccess && (
          <div className="text-sm text-green-600 bg-green-50 p-3 rounded-md">
            Verification email sent! Check your inbox.
          </div>
        )}

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Signing in..." : "Sign In"}
        </Button>
      </form>

      <div className="text-center text-sm space-y-2">
        <div>
          <span className="text-muted-foreground">Don't have an account? </span>
          <Link
            to="/sign-up"
            search={{ redirect: redirectTo }}
            className="text-primary hover:underline font-medium"
            onClick={onNavigateAway}
          >
            Sign up
          </Link>
        </div>
        <div>
          <Link
            to="/forgot-password"
            className="text-primary hover:underline font-medium"
            onClick={onNavigateAway}
          >
            Forgot your password?
          </Link>
        </div>
      </div>
    </div>
  );
}
