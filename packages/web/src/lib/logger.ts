/**
 * Browser-compatible logger for the web package.
 * Provides a consistent API similar to @fifth-door/utils logger
 * while working in browser environments.
 *
 * logger.error automatically captures to Sentry when meta.error is present.
 */

import { Sentry } from "@/lib/sentry";

interface LogMeta {
  [key: string]: unknown;
}

interface Logger {
  info: (message: string, meta?: LogMeta) => void;
  warn: (message: string, meta?: LogMeta) => void;
  error: (message: string, meta?: LogMeta) => void;
  debug: (message: string, meta?: LogMeta) => void;
}

function formatMessage(level: string, message: string, meta?: LogMeta): string {
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";
  return `[${level.toUpperCase()}] ${message}${metaStr}`;
}

export const logger: Logger = {
  info: (message: string, meta?: LogMeta) => {
    console.info(formatMessage("info", message, meta));
  },
  warn: (message: string, meta?: LogMeta) => {
    console.warn(formatMessage("warn", message, meta));
  },
  error: (message: string, meta?: LogMeta) => {
    console.error(formatMessage("error", message, meta));
    if (meta?.error) {
      Sentry.captureException(meta.error);
    }
  },
  debug: (message: string, meta?: LogMeta) => {
    console.debug(formatMessage("debug", message, meta));
  },
};
