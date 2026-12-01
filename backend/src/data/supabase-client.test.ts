import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { createSupabaseCallStore } from "./call-store.js";
import { createSupabaseAdmin, fetchWithTimeout } from "./supabase-client.js";

/** A server that never answers, until the request is aborted. */
const hangs = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("aborted", "AbortError"));
    });
  });

describe("database requests time out", () => {
  it("a request that hangs is abandoned after the timeout", async () => {
    const fetch = fetchWithTimeout(20, hangs);
    await expect(fetch("https://example.supabase.co/rest/v1/calls")).rejects.toThrow(/abort/i);
  });

  it("a hung database becomes a 503 for the caller, not a hung request", async () => {
    const db = createSupabaseAdmin({
      url: "https://example.supabase.co",
      secretKey: "your-secret-key",
      fetch: hangs,
      timeoutMs: 20,
    });
    await expect(createSupabaseCallStore(db).find("x")).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
