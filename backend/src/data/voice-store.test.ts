import { describe, expect, it } from "vitest";
import { ServiceUnavailableError } from "../errors/app-error.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseAdmin } from "./supabase-client.js";
import { createSupabaseVoiceStore } from "./voice-store.js";

const ME = "a8000000-0000-4000-8000-000000000001";
const ATTEMPT = "c8000000-0000-4000-8000-000000000001";

function store(status: number, json: unknown) {
  const calls: { url: string; body: unknown }[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (input, init) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      });
      return Promise.resolve(
        new Response(JSON.stringify(json), {
          status,
          headers: { "content-type": "application/json" },
        }),
      );
    },
  });
  return { voices: createSupabaseVoiceStore(db), calls };
}

describe("Supabase voice store", () => {
  it("reads your latest attempt, or null", async () => {
    const { voices } = store(200, [
      { attempt_id: ATTEMPT, status: "ready", created_at: "2026-12-04T10:00:00+00:00" },
    ]);
    await expect(voices.get(ME)).resolves.toEqual({
      attemptId: ATTEMPT,
      status: "ready",
      createdAt: new Date("2026-12-04T10:00:00Z"),
    });
    await expect(store(200, []).voices.get(ME)).resolves.toBeNull();
    await expect(store(200, [{ status: "done" }]).voices.get(ME)).rejects.toThrow(
      ServiceUnavailableError,
    );
  });

  it("starts an attempt; guests and missing people are refused", async () => {
    const { voices, calls } = store(200, null);
    await voices.start(ME, ATTEMPT);
    expect(calls[0]?.url).toContain("/rpc/start_voice_clone");
    expect(calls[0]?.body).toEqual({ p_user: ME, p_attempt: ATTEMPT });
    for (const code of ["GUEST", "NO_PROFILE"] as const) {
      await expect(store(400, { message: code }).voices.start(ME, ATTEMPT)).rejects.toEqual(
        new StoreRefusal(code),
      );
    }
  });

  it("finishes an attempt, handing back the replaced voice id; a replaced attempt is refused", async () => {
    const { voices, calls } = store(200, "old-voice");
    await expect(voices.finish(ME, ATTEMPT, "new-voice")).resolves.toBe("old-voice");
    expect(calls[0]?.body).toEqual({ p_user: ME, p_attempt: ATTEMPT, p_voice_id: "new-voice" });
    await expect(store(200, null).voices.finish(ME, ATTEMPT, null)).resolves.toBeNull();
    await expect(
      store(400, { message: "SUPERSEDED" }).voices.finish(ME, ATTEMPT, "x"),
    ).rejects.toEqual(new StoreRefusal("SUPERSEDED"));
  });

  it("removes your voice, handing back its id", async () => {
    const { voices, calls } = store(200, "voice-1");
    await expect(voices.remove(ME)).resolves.toBe("voice-1");
    expect(calls[0]?.url).toContain("/rpc/delete_voice_clone");
  });

  it("queues, lists and forgets provider deletions; an odd answer is an outage", async () => {
    const queued = store(200, null);
    await queued.voices.queueDeletion("voice-9");
    await queued.voices.forgetDeletion("voice-9");
    expect(queued.calls.map((c) => c.url.split("/rpc/")[1])).toEqual([
      "queue_voice_deletion",
      "forget_voice_deletion",
    ]);
    expect(queued.calls[0]?.body).toEqual({ p_voice_id: "voice-9" });

    const pending = store(200, ["voice-1", "voice-2"]);
    await expect(pending.voices.pendingDeletions(50)).resolves.toEqual(["voice-1", "voice-2"]);
    expect(pending.calls[0]?.body).toEqual({ p_limit: 50 });
    await expect(store(200, [42]).voices.pendingDeletions(50)).rejects.toBeInstanceOf(
      ServiceUnavailableError,
    );
  });
});
