import { z } from "zod";
import type { AppError } from "./app-error.js";

/** The only error shape clients ever receive. */
export const errorEnvelopeSchema = z.strictObject({
  error: z.strictObject({
    code: z.string(),
    message: z.string(),
    requestId: z.string(),
    details: z.array(z.strictObject({ path: z.string(), message: z.string() })).optional(),
  }),
});

export type ErrorEnvelope = z.infer<typeof errorEnvelopeSchema>;

export function toErrorEnvelope(err: AppError, requestId: string): ErrorEnvelope {
  const { code, message, details } = err;
  return {
    error: { code, message, requestId, ...(details ? { details: [...details] } : {}) },
  };
}
