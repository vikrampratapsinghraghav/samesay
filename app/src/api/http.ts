import type { z } from "zod";
import { apiErrorFrom, badResponseError, networkError } from "./errors.ts";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type HttpDeps = {
  baseUrl: string;
  /** The current Supabase access token, or null when signed out. */
  getToken: () => Promise<string | null>;
  /** Refreshes the session; returns the new token, or null when that failed. */
  refreshToken: () => Promise<string | null>;
  fetch?: typeof fetch;
};

type RequestOptions<S extends z.ZodType | undefined> = {
  body?: unknown;
  /** Sent as multipart instead of JSON (voice upload). */
  form?: FormData;
  /** Parses the answer; leave out for 204 endpoints. */
  schema?: S;
  /** Health checks are the only calls without a token. */
  auth?: boolean;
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
 * retries once (docs/api/API.md "Errors").
 */
export function createHttp({
  baseUrl,
  getToken,
  refreshToken,
  fetch: doFetch = fetch,
}: HttpDeps): Http {
  const send = async (
    method: Method,
    path: string,
    token: string | null,
    options: RequestOptions<z.ZodType | undefined>,
  ) => {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (options.form) body = options.form;
    else if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(options.body);
    }
    try {
      return await doFetch(`${baseUrl}${path}`, { method, headers, ...(body ? { body } : {}) });
    } catch {
      throw networkError();
    }
  };

  return (async (
    method: Method,
    path: string,
    options: RequestOptions<z.ZodType | undefined> = {},
  ) => {
    const needsAuth = options.auth ?? true;
    let response = await send(method, path, needsAuth ? await getToken() : null, options);
    if (response.status === 401 && needsAuth) {
      const fresh = await refreshToken();
      if (fresh) response = await send(method, path, fresh, options);
    }
    const text = await response.text();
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
