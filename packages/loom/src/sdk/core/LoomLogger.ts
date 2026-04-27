/**
 * Simple logger for Loom framework.
 * Works in both browser and Node environments.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogEntry {
  level: LogLevel;
  category: string;
  message: string;
  data?: Record<string, unknown>;
  timestamp: number;
}

type LogListener = (entry: LogEntry) => void;

class LoomLoggerImpl {
  private enabled = true;
  private listeners: LogListener[] = [];

  enable(): void {
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  /** Subscribe to log events */
  subscribe(listener: LogListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  debug(category: string, message: string, data?: Record<string, unknown>): void {
    this.log("debug", category, message, data);
  }

  info(category: string, message: string, data?: Record<string, unknown>): void {
    this.log("info", category, message, data);
  }

  warn(category: string, message: string, data?: Record<string, unknown>): void {
    this.log("warn", category, message, data);
  }

  error(category: string, message: string, data?: Record<string, unknown>): void {
    this.log("error", category, message, data);
  }

  private log(
    level: LogLevel,
    category: string,
    message: string,
    data?: Record<string, unknown>,
  ): void {
    if (!this.enabled) return;

    const entry: LogEntry = {
      level,
      category,
      message,
      data,
      timestamp: Date.now(),
    };

    // Emit to listeners
    for (const listener of this.listeners) {
      listener(entry);
    }

    // Console output
    const prefix = `[Loom:${category}]`;
    const args = data ? [prefix, message, data] : [prefix, message];

    switch (level) {
      case "debug":
        console.debug(...args);
        break;
      case "info":
        console.info(...args);
        break;
      case "warn":
        console.warn(...args);
        break;
      case "error":
        console.error(...args);
        break;
    }
  }
}

export const loomLogger = new LoomLoggerImpl();
export type { LogEntry, LogLevel };
