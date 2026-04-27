import { AsyncLocalStorage } from "node:async_hooks";
import {
  configureSync,
  getAnsiColorFormatter,
  getConsoleSink,
  getJsonLinesFormatter,
  getLogger,
  type LogLevel,
  type LogRecord,
  withContext,
} from "@logtape/logtape";

const APP_LOG_LEVELS = ["debug", "info", "warn", "error"] as const;
type AppLogLevel = (typeof APP_LOG_LEVELS)[number];
type LoggerEnvironment = "development" | "production";

const RESET_COLOR = "\x1b[0m";
const SERVICE_COLORS: Record<string, string> = {
  API: "\x1b[94m",
  JOBS: "\x1b[95m",
  DENO: "\x1b[96m",
};

const contextStorage = new AsyncLocalStorage<Record<string, unknown>>();
const devTextFormatter = getAnsiColorFormatter({
  format: ({ timestamp, level, category, message, record }) => {
    const headerParts = [
      timestamp ?? undefined,
      level,
      category ? `${category}:` : undefined,
    ].filter((part): part is string => Boolean(part));

    let output = `${headerParts.join(" ")}\n${message}`;

    const props = record?.properties;
    if (props && Object.keys(props).length > 0) {
      if (props.error instanceof Error) {
        const { error, ...rest } = props;
        output += `\n${error.stack ?? error.message}`;
        if (Object.keys(rest).length > 0) {
          output += `\n${JSON.stringify(rest)}`;
        }
      } else {
        output += `\n${JSON.stringify(props)}`;
      }
    }

    return output;
  },
});
const productionTextFormatter = getJsonLinesFormatter({ properties: "flatten" });

let configured = false;
let environment: LoggerEnvironment = "development";
let logService: string | undefined;
let logLevel: LogLevel = "info";

const LOG_LEVEL_ALIASES: Record<string, LogLevel> = {
  trace: "trace",
  debug: "debug",
  warn: "warning",
  warning: "warning",
  error: "error",
  fatal: "fatal",
};

function resolveLogLevel(rawLevel: string | undefined): LogLevel {
  return LOG_LEVEL_ALIASES[rawLevel?.trim().toLowerCase() ?? ""] ?? "info";
}

function buildServicePrefix(service: string | undefined, width = 4): string {
  if (!service) {
    return "";
  }
  const label = service.trim().padEnd(width, " ");
  const color = SERVICE_COLORS[service] ?? "\x1b[96m";
  return `${color}${label}${RESET_COLOR} `;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

function normalizeMetadata(meta: unknown[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const args: unknown[] = [];

  for (const value of meta) {
    if (value === undefined) {
      continue;
    }
    if (isPlainObject(value)) {
      Object.assign(result, value);
    } else if (value instanceof Error && result.error === undefined) {
      result.error = value;
    } else {
      args.push(value);
    }
  }

  if (args.length > 0) {
    result.args = args;
  }
  return result;
}

function formatLogRecord(record: LogRecord): readonly unknown[] {
  if (environment === "production") {
    return [productionTextFormatter(record).replaceAll("\r", "").replaceAll("\n", "")];
  }
  return [`${buildServicePrefix(logService)}${devTextFormatter(record).trimEnd()}\n`];
}

function configureTapeLogger(): void {
  configureSync({
    reset: true,
    contextLocalStorage: contextStorage,
    sinks: {
      console: getConsoleSink({
        formatter: formatLogRecord,
      }),
    },
    loggers: [
      { category: [], sinks: ["console"], lowestLevel: logLevel },
      { category: ["logtape", "meta"], sinks: ["console"], lowestLevel: "error" },
    ],
  });
  configured = true;
}

function ensureConfigured(): void {
  if (!configured) setupLogger();
}

const baseLogger = getLogger(["fifth-door"]);
type LogWriter = (message: string, properties: Record<string, unknown>) => void;

function buildLevelRecord<T>(factory: (level: AppLogLevel) => T): Record<AppLogLevel, T> {
  const record = {} as Record<AppLogLevel, T>;
  for (const level of APP_LOG_LEVELS) {
    record[level] = factory(level);
  }
  return record;
}

const writeByLevel = buildLevelRecord<LogWriter>(
  (level) => (message, properties) => baseLogger[level](message, properties),
);

function writeLog(level: AppLogLevel, message: string, ...meta: unknown[]): void {
  ensureConfigured();
  const properties = normalizeMetadata(meta);
  if (logService && properties.service === undefined) {
    properties.service = logService;
  }
  writeByLevel[level](message, properties);
}

export const logger = buildLevelRecord<(message: string, ...meta: unknown[]) => void>(
  (level) =>
    (message, ...meta) =>
      writeLog(level, message, ...meta),
);

interface LoggerSetupOptions {
  service?: string;
  environment?: LoggerEnvironment;
  level?: string;
}

export function setupLogger(options: LoggerSetupOptions = {}): void {
  environment =
    options.environment ?? (process.env.NODE_ENV === "production" ? "production" : "development");
  logService = options.service ?? process.env.LOG_SERVICE?.trim();
  logLevel = resolveLogLevel(options.level ?? process.env.LOG_LEVEL);
  configureTapeLogger();
}

export function runWithLogContext<T>(context: string, fn: () => Promise<T>): Promise<T> {
  ensureConfigured();
  const active = contextStorage.getStore();
  const parent = typeof active?.context === "string" ? active.context : undefined;
  const nextContext = parent ? `${parent} -> ${context}` : context;
  return withContext({ context: nextContext }, fn);
}
