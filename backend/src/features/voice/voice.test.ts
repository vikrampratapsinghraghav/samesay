import { describe, expect, it } from "vitest";
import { StoreRefusal } from "../../data/store-refusal.js";
import type { VoiceAttempt, VoiceStore } from "../../data/voice-store.js";
import type { VoiceCloner } from "../../domain/voice-cloner.js";
import { createLogger } from "../../lib/logger.js";
import { createVoice } from "./voice.js";

const ME = "a8000000-0000-4000-8000-000000000001";
const T0 = new Date("2026-12-04T10:00:00Z");
const AUDIO = { audio: new Uint8Array([1, 2, 3]), mimeType: "audio/mp4" };

/** An in-memory voice store that behaves like the SQL functions. */
function memoryStore(guest = false) {
  let row: (VoiceAttempt & { voiceId: string | null }) | null = null;
  let voiceId: string | null = null;
  const queue = new Set<string>();
  const store: VoiceStore = {
    get: () => Promise.resolve(row && { ...row }),
    start: (_userId, attemptId) => {
      if (guest) return Promise.reject(new StoreRefusal("GUEST"));
      row = { attemptId, status: "processing", createdAt: T0, voiceId: null };
      return Promise.resolve();
    },
    finish: (_userId, attemptId, newId) => {
      if (row?.attemptId !== attemptId || row.status !== "processing") {
        return Promise.reject(new StoreRefusal("SUPERSEDED"));
      }
      if (newId === null) {
        row.status = "failed";
        return Promise.resolve(null);
      }
      const old = voiceId;
      voiceId = newId;
      row.status = "ready";
      if (old && old !== newId) queue.add(old);
      return Promise.resolve(old === newId ? null : old);
    },
    remove: () => {
      const old = voiceId;
      voiceId = null;
      row = null;
      if (old) queue.add(old);
      return Promise.resolve(old);
    },
    queueDeletion: (id) => {
      queue.add(id);
      return Promise.resolve();
    },
    pendingDeletions: (limit) => Promise.resolve([...queue].slice(0, limit)),
    forgetDeletion: (id) => {
      queue.delete(id);
      return Promise.resolve();
    },
  };
  return { store, voiceId: () => voiceId, queue };
}

function setup({
  cloner,
  guest = false,
  left = 2,
  cloneTimeoutMs,
}: {
  cloner?: VoiceCloner | null;
  guest?: boolean;
  left?: number;
  cloneTimeoutMs?: number;
} = {}) {
  const mem = memoryStore(guest);
  const jobs: Promise<void>[] = [];
  const removed: string[] = [];
  const logs: Record<string, unknown>[] = [];
  let clock = T0;
  let n = 0;
  const fakeCloner: VoiceCloner = {
    create: () => Promise.resolve({ voiceId: `voice-${String(++n)}` }),
    remove: (id) => {
      removed.push(id);
      return Promise.resolve();
    },
  };
  const voice = createVoice({
    store: mem.store,
    cloner: cloner === null ? undefined : (cloner ?? fakeCloner),
    budget: { take: () => Promise.resolve(left), peek: () => Promise.resolve(left + 1) },
    now: () => clock,
    ...(cloneTimeoutMs ? { cloneTimeoutMs } : {}),
    newId: () => `c8000000-0000-4000-8000-00000000000${String(jobs.length + 1)}`,
    background: (job) => jobs.push(job),
    logger: createLogger({
      level: "debug",
      write: (line) => logs.push(JSON.parse(line) as Record<string, unknown>),
    }),
  });
  return {
    voice,
    mem,
    removed,
    logs,
    settle: () => Promise.all(jobs),
    tick: (ms: number) => {
      clock = new Date(clock.getTime() + ms);
    },
  };
}

describe("your own voice", () => {
  it("an upload answers processing at once, then becomes ready and calls use it", async () => {
    const { voice, mem, settle } = setup();
    await expect(voice.upload(ME, AUDIO)).resolves.toEqual({ status: "processing", createdAt: T0 });
    await settle();
    await expect(voice.get(ME)).resolves.toEqual({ status: "ready", createdAt: T0 });
    expect(mem.voiceId()).toBe("voice-1");
  });

  it("a new voice replaces the old one, which is deleted at the provider", async () => {
    const { voice, mem, removed, settle } = setup();
    await voice.upload(ME, AUDIO);
    await settle();
    await voice.upload(ME, AUDIO);
    await settle();
    expect(mem.voiceId()).toBe("voice-2");
    expect(removed).toEqual(["voice-1"]);
  });

  it("a provider failure leaves the voice failed (and the old voice in place)", async () => {
    const { voice, logs, settle } = setup({
      cloner: {
        create: () => Promise.reject(new Error("provider down")),
        remove: () => Promise.resolve(),
      },
    });
    await voice.upload(ME, AUDIO);
    await settle();
    await expect(voice.get(ME)).resolves.toMatchObject({ status: "failed" });
    expect(logs.find((l) => l["msg"] === "voice not cloned")).toMatchObject({ userId: ME });
  });

  it("a voice deleted while it was processing is thrown away at the provider", async () => {
    const { voice, removed, settle } = setup();
    await voice.upload(ME, AUDIO);
    await voice.remove(ME);
    await settle();
    expect(removed).toEqual(["voice-1"]);
    await expect(voice.get(ME)).resolves.toBeNull();
  });

  it("still processing after 10 minutes reads as failed", async () => {
    const { voice, tick } = setup({
      cloner: { create: () => new Promise(() => undefined), remove: () => Promise.resolve() },
    });
    await voice.upload(ME, AUDIO);
    tick(11 * 60_000);
    await expect(voice.get(ME)).resolves.toMatchObject({ status: "failed" });
  });

  it("no provider configured: 503, nothing started", async () => {
    const { voice } = setup({ cloner: null });
    await expect(voice.upload(ME, AUDIO)).rejects.toMatchObject({
      status: 503,
      message: "Voice cloning isn't available yet",
    });
    await expect(voice.get(ME)).resolves.toBeNull();
  });

  it("guests get 403; more than 3 tries a day is 429", async () => {
    await expect(setup({ guest: true }).voice.upload(ME, AUDIO)).rejects.toMatchObject({
      status: 403,
      message: "Sign in with your phone number to use your own voice",
    });
    await expect(setup({ left: -1 }).voice.upload(ME, AUDIO)).rejects.toMatchObject({
      status: 429,
    });
  });

  it("deleting works without a provider too; a failed provider delete is logged, not thrown", async () => {
    const { voice, settle } = setup();
    await voice.upload(ME, AUDIO);
    await settle();
    const broken = createVoice({
      store: { ...setup().mem.store, remove: () => Promise.resolve("voice-x") },
      cloner: {
        create: () => Promise.resolve({ voiceId: "v" }),
        remove: () => Promise.reject(new Error("provider down")),
      },
      budget: { take: () => Promise.resolve(1), peek: () => Promise.resolve(2) },
      now: () => T0,
      logger: createLogger({ level: "error", write: () => undefined }),
    });
    await expect(broken.remove(ME)).resolves.toBeUndefined();
    await expect(voice.remove(ME)).resolves.toBeUndefined();
    await expect(voice.get(ME)).resolves.toBeNull();
  });

  it("a provider voice is forgotten in the queue only once the provider deleted it", async () => {
    const { voice, mem, settle } = setup();
    await voice.upload(ME, AUDIO);
    await settle();
    await voice.upload(ME, AUDIO);
    await settle();
    expect([...mem.queue]).toEqual([]);

    let fail = true;
    const flaky = setup({
      cloner: {
        create: () => Promise.resolve({ voiceId: "voice-f" }),
        remove: () => (fail ? Promise.reject(new Error("down")) : Promise.resolve()),
      },
    });
    await flaky.voice.upload(ME, AUDIO);
    await flaky.settle();
    await flaky.voice.remove(ME);
    expect([...flaky.mem.queue]).toEqual(["voice-f"]);
    fail = false;
    await expect(flaky.voice.sweepDeletions()).resolves.toBe(1);
    expect([...flaky.mem.queue]).toEqual([]);
  });

  it("a superseded voice is queued before it is deleted, so an outage can't lose it", async () => {
    const { voice, mem, settle } = setup({
      cloner: {
        create: () => Promise.resolve({ voiceId: "voice-s" }),
        remove: () => Promise.reject(new Error("down")),
      },
    });
    await voice.upload(ME, AUDIO);
    await voice.remove(ME);
    await settle();
    expect([...mem.queue]).toEqual(["voice-s"]);
  });

  it("a clone that times out is aborted, and one that still lands later is deleted", async () => {
    let finishLate: (v: { voiceId: string }) => void = () => undefined;
    let signal: AbortSignal | undefined;
    const removed: string[] = [];
    const { voice, mem, settle } = setup({
      cloneTimeoutMs: 5,
      cloner: {
        create: (input) => {
          signal = input.signal;
          return new Promise((resolve) => {
            finishLate = resolve;
          });
        },
        remove: (id) => {
          removed.push(id);
          return Promise.resolve();
        },
      },
    });
    await voice.upload(ME, AUDIO);
    await settle();
    expect(signal?.aborted).toBe(true);
    await expect(voice.get(ME)).resolves.toMatchObject({ status: "failed" });
    finishLate({ voiceId: "voice-late" });
    await new Promise((r) => setTimeout(r, 0));
    expect(removed).toEqual(["voice-late"]);
    expect([...mem.queue]).toEqual([]);
  });

  it("the sweep does nothing without a provider", async () => {
    await expect(setup({ cloner: null }).voice.sweepDeletions()).resolves.toBe(0);
  });

  it("checks before the upload is read: no provider 503, guests 403, no tries left 429", async () => {
    await expect(
      setup({ cloner: null }).voice.precheck(ME, { guest: false }),
    ).rejects.toMatchObject({ status: 503 });
    await expect(setup().voice.precheck(ME, { guest: true })).rejects.toMatchObject({
      status: 403,
    });
    await expect(setup({ left: -1 }).voice.precheck(ME, { guest: false })).rejects.toMatchObject({
      status: 429,
    });
    await expect(setup().voice.precheck(ME, { guest: false })).resolves.toBeUndefined();
  });

  it("provider errors are logged by name only (they can carry the voice id)", async () => {
    const { voice, logs, settle } = setup({
      cloner: {
        create: () => Promise.reject(new Error("POST /v1/voices/voice-9 failed")),
        remove: () => Promise.resolve(),
      },
    });
    await voice.upload(ME, AUDIO);
    await settle();
    expect(JSON.stringify(logs)).not.toContain("voice-9");
  });
});
