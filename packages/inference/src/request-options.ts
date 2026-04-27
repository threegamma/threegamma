import { MODELS } from "./models";

const CONTEXT_1M_BETA = "context-1m-2025-08-07";
const CONTEXT_MANAGEMENT_BETA = "context-management-2025-06-27";

/**
 * Build Anthropic request options (beta headers) based on model and features.
 * Combines multiple beta headers when needed.
 */
export function getRequestOptions(model: string, options?: { contextManagement?: boolean }) {
  const betas: string[] = [];

  if (model === MODELS.CLAUDE_4_6_OPUS) {
    betas.push(CONTEXT_1M_BETA);
  }

  if (options?.contextManagement) {
    betas.push(CONTEXT_MANAGEMENT_BETA);
  }

  if (betas.length === 0) return undefined;

  return {
    headers: { "anthropic-beta": betas.join(",") },
  };
}
