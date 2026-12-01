import { AsyncLocalStorage } from "node:async_hooks";

type Fields = Record<string, unknown>;

const store = new AsyncLocalStorage<Fields>();

/** Runs `fn` with fields every log line inside it carries (e.g. the request id). */
export function withLogContext<T>(fields: Fields, fn: () => T): T {
  return store.run({ ...fields }, fn);
}

/** Adds fields to the current context (e.g. the user id once signed in). No-op outside one. */
export function addLogContext(fields: Fields): void {
  const current = store.getStore();
  if (current) Object.assign(current, fields);
}

/** The fields of the current context, or none. */
export function logContext(): Fields {
  return store.getStore() ?? {};
}
