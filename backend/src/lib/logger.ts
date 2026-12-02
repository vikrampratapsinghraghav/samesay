import { logContext } from "./log-context.js";

type LogLevel = "debug" | "info" | "warn" | "error";
type Fields = Record<string, unknown>;

export interface Logger {
  debug(msg: string, fields?: Fields): void;
  info(msg: string, fields?: Fields): void;
  warn(msg: string, fields?: Fields): void;
  error(msg: string, fields?: Fields): void;
}

const RANK: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const SECRET_KEY = /secret|token|password|passwd|authorization|cookie|api[-_]?key|private/i;
const MAX_DEPTH = 5;

function sanitizeEntries(value: object, depth: number): Fields {
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [
      k,
      SECRET_KEY.test(k) ? "[redacted]" : sanitize(v, depth + 1),
    ]),
  );
}

function sanitize(value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return "[truncated]";
  if (value instanceof Error) {
    return {
      ...sanitizeEntries(value, depth),
      name: value.name,
      message: value.message,
      stack: value.stack,
      ...(value.cause === undefined ? {} : { cause: sanitize(value.cause, depth + 1) }),
    };
  }
  if (value instanceof Date || value instanceof URL) return value.toJSON();
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  if (value !== null && typeof value === "object") return sanitizeEntries(value, depth);
  return value;
}

interface LoggerOptions {
  level: LogLevel;
  write?: (line: string) => void;
}

/**
 * JSON-lines logger. Every line carries the current request's context (see log-context.ts).
 * Keys that look like secrets are redacted at any depth.
 */
export function createLogger({
  level,
  write = (line) => process.stdout.write(`${line}\n`),
}: LoggerOptions): Logger {
  const log =
    (at: LogLevel) =>
    (msg: string, fields: Fields = {}) => {
      if (RANK[at] < RANK[level]) return;
      // The current request's context (request id, user id) first; the caller's fields win.
      const safe = sanitize({ ...logContext(), ...fields }, 0) as Fields;
      // Base fields last so caller fields can never overwrite them.
      write(JSON.stringify({ ...safe, time: new Date().toISOString(), level: at, msg }));
    };
  return { debug: log("debug"), info: log("info"), warn: log("warn"), error: log("error") };
}
