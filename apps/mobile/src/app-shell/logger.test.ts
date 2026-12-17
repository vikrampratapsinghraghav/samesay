import { createLogger } from "./logger.ts";

describe("createLogger", () => {
  it("writes one JSON line per event, and drops info in release", () => {
    const lines: string[] = [];
    const sink = (_level: string, line: string) => {
      lines.push(line);
    };
    const dev = createLogger({ dev: true, sink });
    dev.info("call state changed", { callId: "c1", to: "accepted" });
    const release = createLogger({ dev: false, sink });
    release.info("dropped");
    release.warn("push failed", { reason: "timeout" });
    release.error("join failed");
    expect(lines.map((l) => JSON.parse(l) as { event: string }).map((l) => l.event)).toEqual([
      "call state changed",
      "push failed",
      "join failed",
    ]);
  });
});
