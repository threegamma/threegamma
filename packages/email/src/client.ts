import { logger } from "@fifth-door/logger";
import { Resend } from "resend";

const EMAIL_FROM = "noreply@fifthdoor.com";

let resendClient: Resend | null = null;

export function isEmailEnabled(): boolean {
  return !!process.env.RESEND_API_KEY;
}

function getClient(): Resend | null {
  if (resendClient) return resendClient;

  if (!isEmailEnabled()) {
    return null;
  }

  resendClient = new Resend(process.env.RESEND_API_KEY);
  return resendClient;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  const client = getClient();
  if (!client) {
    logger.warn("Email is disabled, skipping email", {
      to: options.to,
      subject: options.subject,
    });
    return false;
  }

  try {
    await client.emails.send({
      from: EMAIL_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    return true;
  } catch (error) {
    logger.error("Resend API error", {
      to: options.to,
      subject: options.subject,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}
