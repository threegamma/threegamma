import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";

function AuthenticationError() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8">
        <div className="text-center">
          <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
          <h2 className="mt-6 text-3xl font-bold text-gray-900">Authentication Error</h2>
          <p className="mt-2 text-sm text-gray-600">
            There was an issue signing in to your account
          </p>
        </div>

        <div className="bg-white shadow rounded-lg p-6 text-center">
          <p className="text-gray-700 mb-4">This app is not publicly available at this time.</p>

          <p className="text-sm text-gray-500">
            If you believe you should have access, please contact the development team.
          </p>
        </div>

        <div className="text-center">
          <a href="/sign-in" className="text-indigo-600 hover:text-indigo-500 font-medium">
            ← Back to sign in
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/authentication-error")({
  component: AuthenticationError,
});
