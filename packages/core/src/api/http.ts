import type { z } from "zod";
import { apiErrorFrom, badResponseError, networkError, timeoutError } from "./errors.ts";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type HttpDeps = {
  baseUrl: string;
  /** The current Supabase access token, or null when signed out. */
  getToken: () => Promise<string | null>;
  /** Refreshes the session; returns the new token, or null when that failed. */
  refreshToken: () => Promise<string | null>;
  fetch?: typeof fetch;
  /** How long a request may take before it fails with TIMEOUT (default 8 s). */
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 8_000;

type RequestOptions<S extends z.ZodType | undefined> = {
  body?: unknown;
  /** Sent as multipart instead of JSON (voice upload). */
  form?: FormData;
  /** Parses the answer; leave out for 204 endpoints. */
  schema?: S;
  /** Health checks are the only calls without a token. */
  auth?: boolean;
  /** Overrides the default timeout for one slow request (voice upload). */
  timeoutMs?: number;
  /** Cancels the request (a screen that closed); rejects with an AbortError, not an ApiError. */
  signal?: AbortSignal;
};

type Result<S> = S extends z.ZodType ? z.infer<S> : undefined;

export type Http = <S extends z.ZodType | undefined = undefined>(
  method: Method,
  path: string,
  options?: RequestOptions<S>,
) => Promise<Result<S>>;

/**
 * One request function for the whole app: Bearer token, JSON in and out, every answer parsed
 * with its contract schema, every failure an ApiError. On 401 it refreshes the session and
 * retries once (docs/api/API.md "Errors"). A request that takes too long fails with TIMEOUT,
 * so a slow server can never hang a screen.
 */
export function createHttp({
  baseUrl,
  getToken,
  refreshToken,
  fetch: doFetch = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: HttpDeps): Http {
  const send = async (
    method: Method,
    path: string,
    token: string | null,
    options: RequestOptions<z.ZodType | undefined>,
    signal: AbortSignal,
  ) => {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (options.form) body = options.form;
    else if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    // Cancelled or timed out while waiting for the token: don't start the request.
    signal.throwIfAborted();
    return doFetch(`${baseUrl}${path}`, { method, headers, ...(body ? { body } : {}), signal });
  };

  /** One attempt-or-two (with the 401 retry), bounded by the timeout and the caller's signal. */
  const run = async (
    method: Method,
    path: string,
    options: RequestOptions<z.ZodType | undefined>,
    signal: AbortSignal,
  ) => {
    const needsAuth = options.auth ?? true;
    let response = await send(method, path, needsAuth ? await getToken() : null, options, signal);
    if (response.status === 401 && needsAuth) {
      const fresh = await refreshToken();
      if (fresh) response = await send(method, path, fresh, options, signal);
    }
    return { response, text: await response.text() };
  };

  return (async (
    method: Method,
    path: string,
    options: RequestOptions<z.ZodType | undefined> = {},
  ) => {
    const controller = new AbortController();
    const state = { timedOut: false };
    const timer = setTimeout(() => {
      state.timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? timeoutMs);
    const cancel = () => {
      controller.abort();
    };
    options.signal?.addEventListener("abort", cancel);
    let result: { response: Response; text: string };
    try {
      result = await run(method, path, options, controller.signal);
    } catch (error) {
      if (state.timedOut) throw timeoutError();
      if (options.signal?.aborted) throw error;
      throw networkError();
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", cancel);
    }
    const { response, text } = result;
    let json: unknown = undefined;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = undefined;
      }
    }
    if (!response.ok) throw apiErrorFrom(response.status, json);
    if (!options.schema) return undefined;
    const parsed = options.schema.safeParse(json);
    if (!parsed.success) throw badResponseError(path);
    return parsed.data;
  }) as Http;
}
