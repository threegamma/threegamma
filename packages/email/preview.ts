import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  gameReadyTemplate,
  pendingSignupTemplate,
  resetPasswordTemplate,
  verifyEmailTemplate,
} from "./src/templates";

const templates = {
  gameReady: () => gameReadyTemplate("My Cool Game", "http://localhost:5173/sessions/abc123/chat"),
  verify: () => verifyEmailTemplate("http://localhost:5173/verify?token=abc123"),
  reset: () => resetPasswordTemplate("http://localhost:5173/reset-password?token=abc123"),
  pendingSignup: () => pendingSignupTemplate("http://localhost:5173/claim?token=abc123"),
} as const;

function openHtmlInBrowser(filePath: string) {
  const platform = process.platform;
  if (platform === "darwin") {
    spawn("open", [filePath], { detached: true, stdio: "ignore" }).unref();
  } else if (platform === "win32") {
    spawn("cmd", ["/c", "start", "", filePath], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [filePath], { detached: true, stdio: "ignore" }).unref();
  }
}

const templateName = process.argv[2] as keyof typeof templates;

if (!templateName || !templates[templateName]) {
  console.error(`Usage: bunx tsx packages/email/preview.ts <template>`);
  console.error(`Available templates: ${Object.keys(templates).join(", ")}`);
  process.exit(1);
}

const html = templates[templateName]();
const dir = mkdtempSync(join(tmpdir(), "email-preview-"));
const filePath = join(dir, `${templateName}.html`);
writeFileSync(filePath, html, "utf8");
openHtmlInBrowser(filePath);
console.log(`Opened ${filePath}`);
