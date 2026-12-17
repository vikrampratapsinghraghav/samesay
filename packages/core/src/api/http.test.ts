import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError } from "./errors.ts";
import { createHttp } from "./http.ts";

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

function setup(responses: Response[], tokens = { now: "t1", fresh: "t2" as string | null }) {
  const fetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(responses.shift() ?? json(500)),
  );
  const refreshToken = vi.fn(() => Promise.resolve(tokens.fresh));
  const http = createHttp({
    baseUrl: "http://api.test",
    getToken: () => Promise.resolve(tokens.now),
    refreshToken,
    fetch,
  });
  return { http, fetch, refreshToken };
}

const okSchema = z.object({ ok: z.boolean() });

describe("createHttp", () => {
  it("sends the Bearer token and JSON body, and parses the answer", async () => {
    const { http, fetch } = setup([json(200, { ok: true })]);
    await expect(http("POST", "/api/x", { body: { a: 1 }, schema: okSchema })).resolves.toEqual({
      ok: true,
    });
    expect(fetch).toHaveBeenCalledWith("http://api.test/api/x", {
      method: "POST",
      headers: { authorization: "Bearer t1", "content-type": "application/json" },
      body: '{"a":1}',
      signal: expect.any(AbortSignal) as AbortSignal,
    });
  });

  it("returns undefined for 204", async () => {
    const { http } = setup([new Response(null, { status: 204 })]);
    await expect(http("POST", "/api/read")).resolves.toBeUndefined();
  });

  it("refreshes the session on 401 and retries once with the new token", async () => {
    const { http, fetch, refreshToken } = setup([json(401), json(200, { ok: true })]);
    await expect(http("GET", "/api/x", { schema: okSchema })).resolves.toEqual({ ok: true });
    expect(refreshToken).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({ headers: { authorization: "Bearer t2" } });
  });

  it("gives up after one retry", async () => {
    const envelope = { error: { code: "UNAUTHORIZED", message: "Sign in again", requestId: "r1" } };
    const { http, fetch } = setup([json(401), json(401, envelope)]);
    await expect(http("GET", "/api/x")).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
      requestId: "r1",
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("turns the error envelope into an ApiError", async () => {
    const envelope = {
      error: {
        code: "VALIDATION_FAILED",
        message: "Check the text",
        requestId: "r2",
        details: [{ path: "text", message: "can't be empty" }],
      },
    };
    const { http } = setup([json(400, envelope)]);
    const error = await http("POST", "/api/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_FAILED",
      message: "Check the text",
      details: [{ path: "text" }],
    });
  });

  it("says Something went wrong for a 500 without an envelope", async () => {
    const { http } = setup([new Response("oops", { status: 502 })]);
    await expect(http("GET", "/api/x")).rejects.toMatchObject({ status: 502, code: "INTERNAL" });
  });

  it("reports no connection as a NETWORK error", async () => {
    const http = createHttp({
      baseUrl: "http://api.test",
      getToken: () => Promise.resolve(null),
      refreshToken: () => Promise.resolve(null),
      fetch: () => Promise.reject(new TypeError("Failed to fetch")),
    });
    await expect(http("GET", "/api/x")).rejects.toMatchObject({ status: 0, code: "NETWORK" });
  });

  it("refuses an answer that breaks the contract", async () => {
    const { http } = setup([json(200, { ok: "yes" })]);
    await expect(http("GET", "/api/x", { schema: okSchema })).rejects.toMatchObject({
      code: "BAD_RESPONSE",
    });
  });

  it("sends health checks without a token", async () => {
    const { http, fetch } = setup([json(200, { ok: true })]);
    await http("GET", "/api/health", { auth: false, schema: okSchema });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ headers: {} });
  });

  it("gives up after the timeout with a TIMEOUT error", async () => {
    const http = hangingHttp(20);
    await expect(http("GET", "/api/slow")).rejects.toMatchObject({
      status: 0,
      code: "TIMEOUT",
      message: "Samesay is taking too long to answer. Try again in a moment.",
    });
  });

  it("lets one request wait longer than the default", async () => {
    const answers = vi.fn<typeof globalThis.fetch>(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            resolve(json(200, { ok: true }));
          }, 40),
        ),
    );
    const http = createHttp({
      baseUrl: "http://api.test",
      getToken: () => Promise.resolve("t1"),
      refreshToken: () => Promise.resolve(null),
      fetch: answers,
      timeoutMs: 20,
    });
    await expect(http("GET", "/api/upload", { schema: okSchema, timeoutMs: 200 })).resolves.toEqual(
      { ok: true },
    );
  });

  it("stops when the caller cancels, without calling it a failure", async () => {
    const http = hangingHttp(5_000);
    const controller = new AbortController();
    const request = http("GET", "/api/x", { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    await expect(request).rejects.not.toBeInstanceOf(ApiError);
  });
});

/** A server that never answers until the request is aborted. */
function hangingHttp(timeoutMs: number) {
  return createHttp({
    baseUrl: "http://api.test",
    getToken: () => Promise.resolve("t1"),
    refreshToken: () => Promise.resolve(null),
    timeoutMs,
    fetch: (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      }),
  });
}
