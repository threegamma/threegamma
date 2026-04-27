import { logger } from "@fifth-door/logger";
import { sendEmail } from "./client";
import {
  gameReadyTemplate,
  pendingSignupTemplate,
  resetPasswordTemplate,
  verifyEmailTemplate,
} from "./templates";

const PLACEHOLDER_EMAIL_DOMAIN = "@external.fifthdoor.com";

function getFrontendUrl(): string {
  return process.env.FRONTEND_URL || "http://localhost:5173";
}

export function canReceiveEmail(
  user: {
    email?: string | null;
    emailVerified?: boolean;
  } | null,
): boolean {
  return !!user?.email && !!user.emailVerified && !user.email.endsWith(PLACEHOLDER_EMAIL_DOMAIN);
}

export async function sendGameReadyEmail(
  user: { email?: string | null; emailVerified?: boolean } | null,
  gameTitle: string,
  sessionId: string,
): Promise<void> {
  if (!canReceiveEmail(user)) return;

  const studioUrl = `${getFrontendUrl()}/sessions/${sessionId}/chat`;
  const sent = await sendEmail({
    to: user!.email!,
    subject: "Your game is ready - Fifth Door",
    html: gameReadyTemplate(gameTitle, studioUrl),
  });

  if (sent) {
    logger.info("Game ready email sent", { email: user!.email, gameTitle });
  }
}

export async function sendVerificationEmail(email: string, token: string): Promise<void> {
  const verifyUrl = `${getFrontendUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail({
    to: email,
    subject: "Verify your email - Fifth Door",
    html: verifyEmailTemplate(verifyUrl),
  });

  if (sent) {
    logger.info("Verification email sent", { email });
  }
}

export async function sendResetPasswordEmail(email: string, token: string): Promise<void> {
  const resetUrl = `${getFrontendUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail({
    to: email,
    subject: "Reset your password - Fifth Door",
    html: resetPasswordTemplate(resetUrl),
  });

  if (sent) {
    logger.info("Reset password email sent", { email });
  }
}

export async function sendPendingSignupEmail(email: string, token: string): Promise<void> {
  const claimUrl = `${getFrontendUrl()}/complete-signup?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail({
    to: email,
    subject: "Complete your Fifth Door sign up",
    html: pendingSignupTemplate(claimUrl),
  });

  if (sent) {
    logger.info("Pending signup email sent", { email });
  }
}
