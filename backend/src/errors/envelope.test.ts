import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "./app-error.js";
import { errorEnvelopeSchema, toErrorEnvelope } from "./envelope.js";

describe("toErrorEnvelope", () => {
  it("builds a schema-valid envelope with the request id", () => {
    const body = toErrorEnvelope(new NotFoundError(), "req-1");
    expect(errorEnvelopeSchema.parse(body)).toEqual({
      error: { code: "NOT_FOUND", message: "Not found", requestId: "req-1" },
    });
  });

  it("includes details only when present", () => {
    const body = toErrorEnvelope(new ValidationError("bad", [{ path: "a", message: "m" }]), "r");
    expect(body.error.details).toEqual([{ path: "a", message: "m" }]);
    expect("details" in toErrorEnvelope(new NotFoundError(), "r").error).toBe(false);
  });
});
