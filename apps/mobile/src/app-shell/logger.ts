/**
 * The app's logger. Ids and states only: never phone numbers, names, tokens or message text
 * (mobile-architecture.md §3). In release builds only warnings and errors are kept.
 */
export type LogFields = Record<string, string | number | boolean | null | undefined>;

export type Logger = {
  info: (event: string, fields?: LogFields) => void;
  warn: (event: string, fields?: LogFields) => void;
  error: (event: string, fields?: LogFields) => void;
};

type Sink = (level: "info" | "warn" | "error", line: string) => void;

const consoleSink: Sink = (level, line) => {
  console[level](line);
};

export function createLogger({ dev, sink = consoleSink }: { dev: boolean; sink?: Sink }): Logger {
  const write = (level: "info" | "warn" | "error", event: string, fields: LogFields = {}) => {
    if (level === "info" && !dev) return;
    sink(level, JSON.stringify({ level, event, ...fields }));
  };
  return {
    info: (event, fields) => {
      write("info", event, fields);
    },
    warn: (event, fields) => {
      write("warn", event, fields);
    },
    error: (event, fields) => {
      write("error", event, fields);
    },
  };
}

export const logger = createLogger({
  dev: typeof __DEV__ !== "undefined" && __DEV__,
});
