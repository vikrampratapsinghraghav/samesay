import { z } from "zod";

/** The backend's one error shape (docs/api/API.md "Errors"). */
const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

export type ApiErrorDetail = { path: string; message: string };

/**
 * Every failed API call ends up as one of these. `message` is always safe to show.
 * status 0 = no answer at all (offline, server down, CORS); code then says which.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | undefined;
  readonly details: ApiErrorDetail[];

  constructor(init: {
    status: number;
    code: string;
    message: string;
    requestId?: string | undefined;
    details?: ApiErrorDetail[] | undefined;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.requestId = init.requestId;
    this.details = init.details ?? [];
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

const GENERIC = "Something went wrong. Try again in a moment.";

/** Builds an ApiError from a failed response's status and (maybe) JSON body. */
export function apiErrorFrom(status: number, body: unknown): ApiError {
  const parsed = errorEnvelopeSchema.safeParse(body);
  if (parsed.success) {
    const { code, message, requestId, details } = parsed.data.error;
    return new ApiError({ status, code, message, requestId, details });
  }
  return new ApiError({ status, code: status >= 500 ? "INTERNAL" : "UNKNOWN", message: GENERIC });
}

/** No answer from the server: offline, wrong URL or blocked by CORS. */
export const networkError = () =>
  new ApiError({
    status: 0,
    code: "NETWORK",
    message: "Can't reach Samesay. Check your internet connection and try again.",
  });

/** No answer in time: the server is slow or the connection stalled. */
export const timeoutError = () =>
  new ApiError({
    status: 0,
    code: "TIMEOUT",
    message: "Samesay is taking too long to answer. Try again in a moment.",
  });

/** The server answered with something that doesn't match the contract. */
export const badResponseError = (path: string) =>
  new ApiError({
    status: 0,
    code: "BAD_RESPONSE",
    message: GENERIC,
    details: [{ path, message: "unexpected response" }],
  });
