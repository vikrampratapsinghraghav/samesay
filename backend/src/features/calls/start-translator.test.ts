import { describe, expect, it } from "vitest";
import type { CallPerson } from "../../data/profile-store.js";
import { createLogger } from "../../lib/logger.js";
import { createStartTranslator } from "./start-translator.js";

const CALL = { id: "call-1", code: "c-abcdefghjkmn", callerId: "vikram", calleeId: "anna" };

interface Setup {
  people?: Record<string, { lang: string; isGuest: boolean }>;
  usedToday?: Record<string, number>;
  failDispatch?: boolean;
}

function setup({
  people = { vikram: { lang: "en", isGuest: false }, anna: { lang: "uz", isGuest: false } },
  usedToday = {},
  failDispatch = false,
}: Setup = {}) {
  const dispatched: { room: string; metadata: unknown }[] = [];
  const marked: string[] = [];
  const logs: Record<string, unknown>[] = [];
  const start = createStartTranslator({
    profiles: {
      displayName: () => Promise.resolve(null),
      languages: (ids) =>
        Promise.resolve(
          ids.map((userId): CallPerson => ({
            userId,
            lang: people[userId]?.lang ?? "en",
            isGuest: people[userId]?.isGuest ?? false,
            voiceId: userId === "vikram" ? "voice-v" : null,
          })),
        ),
      translatedSecondsToday: (id) => Promise.resolve(usedToday[id] ?? 0),
      findByUsername: () => Promise.resolve(null),
      findByPhone: () => Promise.resolve(null),
      search: () => Promise.resolve([]),
      touchLastSeen: () => Promise.resolve(),
      people: () => Promise.resolve([]),
    },
    markTranslated: (callId) => {
      marked.push(callId);
      return Promise.resolve();
    },
    dispatch: {
      start: (room, metadata) => {
        if (failDispatch) return Promise.reject(new Error("livekit down"));
        dispatched.push({ room, metadata });
        return Promise.resolve();
      },
    },
    logger: createLogger({
      level: "debug",
      write: (l) => logs.push(JSON.parse(l) as Record<string, unknown>),
    }),
  });
  return { start: () => start(CALL), dispatched, marked, logs };
}

describe("start the translator", () => {
  it("sends it in with each person's language and voice and what's left of today's budget", async () => {
    const { start, dispatched, marked } = setup({ usedToday: { vikram: 600 } });
    await start();
    expect(dispatched).toEqual([
      {
        room: "c-abcdefghjkmn",
        metadata: {
          participants: [
            { userId: "vikram", lang: "en", voiceId: "voice-v" },
            { userId: "anna", lang: "uz", voiceId: null },
          ],
          limitSeconds: 7200 - 600,
        },
      },
    ]);
    expect(marked).toEqual(["call-1"]);
  });

  it("a guest in the call means the smaller guest budget (20 minutes a day)", async () => {
    const { start, dispatched } = setup({
      people: { vikram: { lang: "en", isGuest: false }, anna: { lang: "uz", isGuest: true } },
    });
    await start();
    expect(dispatched[0]?.metadata).toMatchObject({ limitSeconds: 1200 });
  });

  it("no translator when either person has less than a minute left today", async () => {
    const { start, dispatched, marked, logs } = setup({ usedToday: { anna: 7150 } });
    await start();
    expect(dispatched).toEqual([]);
    expect(marked).toEqual([]);
    expect(logs.some((l) => l["msg"] === "translation budget used up")).toBe(true);
  });

  it("does nothing when both speak the same language", async () => {
    const { start, dispatched } = setup({
      people: { vikram: { lang: "en", isGuest: false }, anna: { lang: "en", isGuest: false } },
    });
    await start();
    expect(dispatched).toEqual([]);
  });

  it("never fails the call: a dispatch error is logged and the call goes on untranslated", async () => {
    const { start, logs, marked } = setup({ failDispatch: true });
    await expect(start()).resolves.toBeUndefined();
    expect(logs.some((l) => l["level"] === "error")).toBe(true);
    expect(marked).toEqual([]);
  });
  it("a missing profile means no translator, never a guess", async () => {
    const dispatched: unknown[] = [];
    const start = createStartTranslator({
      profiles: {
        displayName: () => Promise.resolve(null),
        languages: () =>
          Promise.resolve([{ userId: "vikram", lang: "en", voiceId: null, isGuest: false }]),
        translatedSecondsToday: () => Promise.resolve(0),
        findByUsername: () => Promise.resolve(null),
        findByPhone: () => Promise.resolve(null),
        search: () => Promise.resolve([]),
        touchLastSeen: () => Promise.resolve(),
        people: () => Promise.resolve([]),
      },
      markTranslated: () => Promise.resolve(),
      dispatch: {
        start: (room) => {
          dispatched.push(room);
          return Promise.resolve();
        },
      },
      logger: createLogger({ level: "error", write: () => undefined }),
    });
    await start(CALL);
    expect(dispatched).toEqual([]);
  });
});
