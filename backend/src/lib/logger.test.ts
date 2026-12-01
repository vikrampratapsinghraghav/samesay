import { describe, expect, it } from "vitest";
import { withLogContext } from "./log-context.js";
import { createLogger } from "./logger.js";

function capture(level: "debug" | "info" | "warn" | "error" = "info") {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger({
    level,
    write: (line) => lines.push(JSON.parse(line) as Record<string, unknown>),
  });
  return { logger, lines };
}

describe("createLogger", () => {
  it("writes one JSON line with level, message and fields", () => {
    const { logger, lines } = capture();
    logger.info("hello", { requestId: "r1" });
    expect(lines).toEqual([
      expect.objectContaining({ level: "info", msg: "hello", requestId: "r1" }),
    ]);
    expect(typeof lines[0]?.time).toBe("string");
  });

  it("carries the request's context on every line; the caller's fields win", () => {
    const { logger, lines } = capture();
    withLogContext({ requestId: "r9", userId: "u1" }, () => {
      logger.info("push failed", { callId: "c1", userId: "override" });
    });
    expect(lines[0]).toMatchObject({ requestId: "r9", userId: "override", callId: "c1" });
  });

  it("drops messages below the configured level", () => {
    const { logger, lines } = capture("warn");
    logger.info("skip");
    logger.warn("keep");
    expect(lines.map((l) => l.msg)).toEqual(["keep"]);
  });

  it("redacts secret-looking keys at any depth", () => {
    const { logger, lines } = capture();
    logger.info("x", {
      authorization: "Bearer abc",
      nested: { apiKey: "k", password: "p", safe: 1 },
    });
    expect(lines[0]).toMatchObject({
      authorization: "[redacted]",
      nested: { apiKey: "[redacted]", password: "[redacted]", safe: 1 },
    });
  });

  it("does not let fields overwrite time, level or msg", () => {
    const { logger, lines } = capture();
    logger.error("real", { level: "debug", msg: "fake", time: "never" });
    expect(lines[0]).toMatchObject({ level: "error", msg: "real" });
    expect(lines[0]?.time).not.toBe("never");
  });

  it("keeps an error's own properties (redacted) and stringifies dates", () => {
    const { logger, lines } = capture();
    const err = Object.assign(new Error("e"), { code: "X", status: 503, token: "t" });
    logger.error("failed", { err, at: new Date("2026-01-01T00:00:00Z") });
    expect(lines[0]).toMatchObject({
      err: { code: "X", status: 503, token: "[redacted]" },
      at: "2026-01-01T00:00:00.000Z",
    });
  });

  it("serialises errors with their cause", () => {
    const { logger, lines } = capture();
    logger.error("failed", { err: new Error("outer", { cause: new Error("inner") }) });
    expect(lines[0]).toMatchObject({
      err: { name: "Error", message: "outer", cause: { message: "inner" } },
    });
  });
});
