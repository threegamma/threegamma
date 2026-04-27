import { posix as path } from "node:path";
import { logger } from "@fifth-door/logger";
import { shellQuote } from "@fifth-door/utils/node";
import {
  FileNotFoundError,
  InvalidArgumentError,
  NotEnoughSpaceError,
  Sandbox,
  SandboxError,
  TemplateError,
} from "e2b";

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export interface RunBackgroundOptions {
  cwd?: string;
}

/** Workspace root inside the agent sandbox */
export const SANDBOX_WORKSPACE = "/home/user/workspace";

export class SandboxHandle {
  static readonly #WORKSPACE_DIR = SANDBOX_WORKSPACE;

  static #resolveWorkspacePath(inputPath: string): string {
    const trimmed = inputPath.trim();
    const dir = SandboxHandle.#WORKSPACE_DIR;

    if (!trimmed || trimmed === ".") {
      return dir;
    }

    if (trimmed === dir) {
      return dir;
    }

    if (trimmed.startsWith(`${dir}/`)) {
      return SandboxHandle.#validateWorkspacePath(trimmed);
    }

    if (trimmed.startsWith("/")) {
      throw new Error(
        `Absolute path "${inputPath}" is not allowed. Use workspace-relative paths like "game/index.ts".`,
      );
    }

    return SandboxHandle.#validateWorkspacePath(path.join(dir, trimmed));
  }

  static #validateWorkspacePath(absolutePath: string): string {
    const dir = SandboxHandle.#WORKSPACE_DIR;
    const normalized = path.normalize(absolutePath);
    if (normalized !== dir && !normalized.startsWith(`${dir}/`)) {
      throw new Error(`Path traversal detected: ${absolutePath}`);
    }
    return normalized;
  }

  get sandboxId(): string {
    return this.#sandbox.sandboxId;
  }

  #sandbox: Sandbox;

  constructor(e2bSandbox: Sandbox) {
    this.#sandbox = e2bSandbox;
  }

  async readFile(filePath: string): Promise<string> {
    return this.#withReconnect(async () => {
      const resolved = SandboxHandle.#resolveWorkspacePath(filePath);
      const content = await this.#sandbox.files.read(resolved, { format: "text" });
      return content;
    });
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    return this.#withReconnect(async () => {
      const resolved = SandboxHandle.#resolveWorkspacePath(filePath);
      await this.#sandbox.files.write(resolved, content);
    });
  }

  async writeFilesBatch(files: Array<{ path: string; content: string }>): Promise<void> {
    if (files.length === 0) return;

    return this.#withReconnect(async () => {
      const entries = files.map((f) => ({
        path: f.path.startsWith(SandboxHandle.#WORKSPACE_DIR)
          ? SandboxHandle.#validateWorkspacePath(f.path)
          : SandboxHandle.#resolveWorkspacePath(f.path),
        data: f.content,
      }));
      await this.#sandbox.files.write(entries);
    });
  }

  async executeCommand(command: string): Promise<CommandResult> {
    return this.#runCommand(command);
  }

  async runBackgroundCommand(command: string, options?: RunBackgroundOptions): Promise<void> {
    await this.#withReconnect(async () => {
      const opts = { background: true as const, cwd: options?.cwd };
      await this.#sandbox.commands.run(command, opts);
    });
  }

  async deleteFile(filePath: string): Promise<void> {
    const resolved = SandboxHandle.#resolveWorkspacePath(filePath);
    const result = await this.#runCommand(`rm -f ${shellQuote(resolved)}`);
    if (result.exitCode !== 0) {
      throw new Error(result.stderr || `Failed to delete file: ${filePath}`);
    }
  }

  async listFiles(dir: string): Promise<string[]> {
    const resolved = SandboxHandle.#resolveWorkspacePath(dir);
    const result = await this.#runCommand(
      `if [ -d ${shellQuote(resolved)} ]; then ls -1Ap ${shellQuote(resolved)}; fi`,
    );
    if (result.exitCode !== 0) {
      throw new Error(result.stderr || `Failed to list directory: ${dir}`);
    }
    return result.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  async grep(pattern: string, searchPath: string): Promise<CommandResult> {
    const resolved = SandboxHandle.#resolveWorkspacePath(searchPath);
    return this.#runCommand(
      `grep -rn --exclude-dir=node_modules --exclude-dir=dist ${shellQuote(pattern)} ${shellQuote(resolved)} 2>/dev/null || true`,
    );
  }

  async #reconnect(): Promise<void> {
    logger.info(`Reconnecting to sandbox ${this.#sandbox.sandboxId}...`);
    this.#sandbox = await Sandbox.connect(this.#sandbox.sandboxId);
    logger.info(`Reconnected to sandbox ${this.#sandbox.sandboxId}`);
  }

  static #isTransientSandboxError(error: unknown): error is SandboxError {
    if (!(error instanceof SandboxError)) return false;
    if (error instanceof FileNotFoundError) return false;
    if (error instanceof InvalidArgumentError) return false;
    if (error instanceof NotEnoughSpaceError) return false;
    if (error instanceof TemplateError) return false;
    return true;
  }

  async #withReconnect<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (SandboxHandle.#isTransientSandboxError(error)) {
        logger.warn(`Sandbox ${this.#sandbox.sandboxId} transient error, reconnecting...`, {
          error: error.message,
          errorType: error.constructor.name,
        });
        await new Promise((r) => setTimeout(r, 500));
        await this.#reconnect();
        return await operation();
      }
      const errorType = error instanceof Error ? error.constructor.name : typeof error;
      logger.error(
        `Operation failed on sandbox ${this.#sandbox.sandboxId} (${errorType}): ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async #runCommand(command: string): Promise<CommandResult> {
    return this.#withReconnect(async () => {
      try {
        const result = await this.#sandbox.commands.run(command);
        return { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode };
      } catch (error) {
        const cmdError = error as { stdout?: string; stderr?: string; exitCode?: number };
        if (typeof cmdError.exitCode === "number") {
          return {
            stdout: cmdError.stdout || "",
            stderr: cmdError.stderr || "",
            exitCode: cmdError.exitCode,
          };
        }
        throw error;
      }
    });
  }
}
