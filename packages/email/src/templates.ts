const BRAND_PRIMARY = "#074030";
const BRAND_BG = "#f7f6f3";

const LOGO_SVG = `<svg viewBox="0 0 222 213" width="32" height="32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M97.2497 4.29708C105.509 -1.43235 116.476 -1.43237 124.736 4.29708L125.134 4.57902L125.137 4.58154L212.051 67.5553L212.444 67.8456C220.61 74.0109 224.003 84.7001 220.814 94.4776L220.815 94.4784L187.611 196.379C184.384 206.334 175.102 213 164.713 213H57.287C46.8657 213 37.6235 206.29 34.3905 196.383L34.3888 196.379L1.18491 94.4784L1.18574 94.4776C-2.00306 84.7001 1.39023 74.0109 9.55625 67.8456L9.94914 67.5553L96.8476 4.58238L96.8517 4.57902L97.2497 4.29708ZM114.18 19.7523C112.283 18.3821 109.702 18.3818 107.805 19.7523L107.806 19.7531L20.9032 82.7294L20.899 82.7328C19.0749 84.0531 18.2963 86.3453 18.8935 88.4604L18.9563 88.6643L18.9571 88.6685L52.1594 190.565C52.8765 192.763 54.942 194.275 57.287 194.275H164.713C167.083 194.275 169.132 192.757 169.832 190.59L169.836 190.58L169.839 190.569L203.043 88.6685L203.044 88.6643L203.107 88.4604C203.704 86.3453 202.925 84.0531 201.101 82.7328L201.098 82.7294L114.18 19.7523Z" fill="white"/>
  <path d="M131.552 163.951H89.6522C81.8238 163.951 76.9164 155.467 80.8189 148.667L98.0414 118.613C91.0893 114.365 86.4507 106.687 86.4507 97.9332C86.4507 84.568 97.2586 73.7308 110.602 73.7308C123.945 73.7308 134.765 84.568 134.765 97.9332C134.765 106.687 130.126 114.353 123.174 118.601L140.397 148.667C144.299 155.467 139.392 163.951 131.552 163.951Z" fill="white"/>
</svg>`;

function wrapTemplate(content: string, preheader?: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>@import url('https://fonts.googleapis.com/css2?family=Bungee&display=swap');</style>
</head>
<body style="margin: 0; padding: 0;">
  ${preheader ? `<div style="display: none; max-height: 0; overflow: hidden;">${preheader}</div>` : ""}
  <div style="background-color: ${BRAND_BG}; padding: 32px 16px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <div style="max-width: 600px; margin: 0 auto;">
      <div style="background-color: ${BRAND_PRIMARY}; border-radius: 12px 12px 0 0; padding: 24px; text-align: center;">
        <a href="https://play.fifthdoor.com" style="text-decoration: none; color: white;">
          <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;"><tr>
            <td style="vertical-align: middle; padding-right: 10px;">${LOGO_SVG}</td>
            <td style="vertical-align: middle; font-family: 'Bungee', sans-serif; font-size: 20px; font-weight: 400; color: white;">Fifth Door</td>
          </tr></table>
        </a>
      </div>
      <div style="background-color: white; border: 1px solid #e8e6e1; border-top: none; border-radius: 0 0 12px 12px;">
        <div style="padding: 32px 32px 24px;">
          ${content}
        </div>
        <div style="border-top: 1px solid #e8e6e1; padding: 20px 32px; text-align: center;">
          <p style="margin: 0; font-size: 13px; color: #999;">
            <a href="https://play.fifthdoor.com" style="color: #999; text-decoration: none;">fifthdoor.com</a>
          </p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function button(href: string, text: string): string {
  return `
    <a href="${href}" style="background-color: ${BRAND_PRIMARY}; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: 500; font-size: 16px;">
      ${text}
    </a>
  `;
}

function muted(text: string): string {
  return `<p style="color: #888; font-size: 14px; margin-top: 20px;">${text}</p>`;
}

export function gameReadyTemplate(gameTitle: string, studioUrl: string): string {
  return wrapTemplate(
    `
    <h1 style="margin-top: 0;">Your game is ready!</h1>
    <p><strong>${gameTitle}</strong> has finished building and is ready to play.</p>
    <p style="text-align: center; margin: 28px 0;">${button(studioUrl, "View Your Game")}</p>
    ${muted(`Or copy and paste this link: ${studioUrl}`)}
  `,
    `${gameTitle} has finished building and is ready to play.`,
  );
}

export function verifyEmailTemplate(verifyUrl: string): string {
  return wrapTemplate(
    `
    <h1 style="margin-top: 0;">Welcome to Fifth Door!</h1>
    <p>Please verify your email address by clicking the link below:</p>
    <p style="text-align: center; margin: 28px 0;">${button(verifyUrl, "Verify Email")}</p>
    ${muted(`Or copy and paste this link: ${verifyUrl}`)}
    ${muted("If you didn't create an account, you can safely ignore this email.")}
  `,
    "Verify your email to get started with Fifth Door.",
  );
}

export function resetPasswordTemplate(resetUrl: string): string {
  return wrapTemplate(
    `
    <h1 style="margin-top: 0;">Reset your password</h1>
    <p>Click the link below to reset your password:</p>
    <p style="text-align: center; margin: 28px 0;">${button(resetUrl, "Reset Password")}</p>
    ${muted(`Or copy and paste this link: ${resetUrl}`)}
    ${muted("This link will expire in 24 hours. If you didn't request a password reset, you can safely ignore this email.")}
  `,
    "Use this link to reset your Fifth Door password.",
  );
}

export function pendingSignupTemplate(claimUrl: string): string {
  return wrapTemplate(
    `
    <h1 style="margin-top: 0;">Confirm your email</h1>
    <p>Click the link below to finish creating your Fifth Door account:</p>
    <p style="text-align: center; margin: 28px 0;">${button(claimUrl, "Complete Sign Up")}</p>
    ${muted(`Or copy and paste this link: ${claimUrl}`)}
    ${muted("This link expires in 24 hours. If you did not request this, you can ignore this email.")}
  `,
    "Complete your Fifth Door account setup.",
  );
}
