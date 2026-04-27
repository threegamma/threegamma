import { logger } from "@fifth-door/logger";
import { NotFoundError, Sandbox } from "e2b";
import { SandboxHandle } from "./SandboxHandle";

const SANDBOX_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes (E2B default)
const SANDBOX_TEMPLATE =
  process.env.E2B_TEMPLATE ??
  (process.env.NODE_ENV === "production" ? "fifth-door/sandbox" : "fifth-door/sandbox-dev");

export class SandboxService {
  /** Avoids redundant E2B round-trips when Inngest step replay re-executes connect calls. */
  #cache = new Map<string, SandboxHandle>();

  /**
   * Bypasses the cache to always verify the sandbox is alive with E2B.
   * If the sandbox expired, creates a new one.
   */
  async connectOrCreate(sandboxId?: string | null): Promise<SandboxHandle> {
    if (sandboxId) {
      try {
        return await this.freshConnect(sandboxId);
      } catch (error: unknown) {
        if (!(error instanceof NotFoundError)) {
          throw error;
        }
        this.#cache.delete(sandboxId);
        logger.info(`Sandbox ${sandboxId} expired, creating new one...`);
      }
    }

    const e2bSandbox = await Sandbox.betaCreate(SANDBOX_TEMPLATE, {
      autoPause: true,
      allowInternetAccess: false,
      timeoutMs: SANDBOX_TIMEOUT_MS,
    });
    logger.info(`Created sandbox ${e2bSandbox.sandboxId}`, { template: SANDBOX_TEMPLATE });
    const handle = new SandboxHandle(e2bSandbox);
    this.#cache.set(handle.sandboxId, handle);
    return handle;
  }

  async connect(sandboxId: string): Promise<SandboxHandle> {
    const cached = this.#cache.get(sandboxId);
    if (cached) {
      return cached;
    }

    return this.freshConnect(sandboxId);
  }

  private async freshConnect(sandboxId: string): Promise<SandboxHandle> {
    logger.info(`Connecting to E2B sandbox ${sandboxId}...`);
    const sandbox = await Sandbox.connect(sandboxId);
    logger.info(`Connected to sandbox ${sandboxId}`);
    const handle = new SandboxHandle(sandbox);
    this.#cache.set(sandboxId, handle);
    return handle;
  }
}
