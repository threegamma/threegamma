import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordPage,
});
