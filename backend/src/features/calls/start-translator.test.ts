import { describe, expect, it } from "vitest";
import type { StoredCall } from "../../data/call-store.js";
import { createLogger } from "../../lib/logger.js";
import { createStartTranslator } from "./start-translator.js";

const CALL = { code: "c-abcdefghjkmn", callerId: "vikram", calleeId: "anna" } as const;

function setup(langs: Record<string, string>, failDispatch = false) {
  const dispatched: { room: string; metadata: unknown }[] = [];
  const logs: Record<string, unknown>[] = [];
  const start = createStartTranslator({
    profiles: {
      displayName: () => Promise.resolve(null),
      languages: (ids) =>
        Promise.resolve(
          ids.map((userId) => ({
            userId,
            lang: langs[userId] ?? "en",
            voiceId: userId === "vikram" ? "voice-v" : null,
          })),
        ),
    },
    dispatch: {
      start: (room, metadata) => {
        if (failDispatch) return Promise.reject(new Error("livekit down"));
        dispatched.push({ room, metadata: JSON.parse(metadata) });
        return Promise.resolve();
      },
    },
    logger: createLogger({
      level: "debug",
      write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
    }),
  });
  return {
    start: (c: Pick<StoredCall, "code" | "callerId" | "calleeId">) => start(c),
    dispatched,
    logs,
  };
}

describe("start the translator", () => {
  it("sends the translator into the call with each person's language and voice", async () => {
    const { start, dispatched } = setup({ vikram: "en", anna: "uz" });
    await start(CALL);
    expect(dispatched).toEqual([
      {
        room: "c-abcdefghjkmn",
        metadata: {
          participants: [
            { userId: "vikram", lang: "en", voiceId: "voice-v" },
            { userId: "anna", lang: "uz", voiceId: null },
          ],
        },
      },
    ]);
  });

  it("does nothing when both speak the same language", async () => {
    const { start, dispatched } = setup({ vikram: "en", anna: "en" });
    await start(CALL);
    expect(dispatched).toEqual([]);
  });

  it("never fails the call: a dispatch error is logged and the call goes on untranslated", async () => {
    const { start, logs } = setup({ vikram: "en", anna: "uz" }, true);
    await expect(start(CALL)).resolves.toBeUndefined();
    expect(logs.some((l) => l["level"] === "error")).toBe(true);
  });
});
