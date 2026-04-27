import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

interface ResetPasswordSearch {
  token: string;
}

function ResetPasswordPage() {
  const { token } = Route.useSearch();

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Invalid Reset Link</h1>
          <p className="text-gray-600 mb-4">
            This password reset link is missing the required token.
          </p>
          <a href="/forgot-password" className="text-primary hover:underline font-medium">
            Request a new password reset link
          </a>
        </div>
      </div>
    );
  }

  return <ResetPasswordForm token={token} />;
}

export const Route = createFileRoute("/reset-password")({
  component: ResetPasswordPage,
  validateSearch: (search: Record<string, unknown>): ResetPasswordSearch => {
    return {
      token: (search.token as string) || "",
    };
  },
});
