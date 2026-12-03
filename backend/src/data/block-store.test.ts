import { describe, expect, it } from "vitest";
import { createSupabaseBlockStore } from "./block-store.js";
import { StoreRefusal } from "./store-refusal.js";
import { createSupabaseAdmin } from "./supabase-client.js";

const ME = "a2000000-0000-4000-8000-000000000001";
const ANNA = "b2000000-0000-4000-8000-000000000001";

function store(status: number, json: unknown) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  const db = createSupabaseAdmin({
    url: "https://example.supabase.co",
    secretKey: "your-secret-key",
    fetch: (input, init) => {
      calls.push({
        url: input instanceof Request ? input.url : String(input),
        method: init?.method ?? "GET",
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
  return { blocks: createSupabaseBlockStore(db), calls };
}

describe("Supabase block store", () => {
  it("blocks through block_user()", async () => {
    const { blocks, calls } = store(200, null);
    await blocks.block(ME, ANNA);
    expect(calls[0]?.url).toContain("/rpc/block_user");
    expect(calls[0]?.body).toEqual({ p_user: ME, p_other: ANNA });
  });

  it.each(["NO_PROFILE", "SELF_BLOCK"] as const)("%s is a refusal", async (code) => {
    const err: unknown = await store(400, { message: code })
      .blocks.block(ME, ANNA)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(StoreRefusal);
    expect(err).toMatchObject({ code });
  });

  it("unblocks only your own block", async () => {
    const { blocks, calls } = store(200, null);
    await blocks.unblock(ME, ANNA);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toContain(`blocker_id=eq.${ME}`);
    expect(calls[0]?.url).toContain(`blocked_id=eq.${ANNA}`);
  });

  it("lists who you blocked, newest first", async () => {
    const { blocks, calls } = store(200, [{ blocked_id: ANNA }]);
    await expect(blocks.blockedBy(ME)).resolves.toEqual([ANNA]);
    expect(calls[0]?.url).toContain("order=created_at.desc");
  });

  it("says whether someone blocked you", async () => {
    await expect(store(200, [{ blocked_id: ME }]).blocks.hasBlocked(ANNA, ME)).resolves.toBe(true);
    await expect(store(200, []).blocks.hasBlocked(ANNA, ME)).resolves.toBe(false);
  });

  it("outages are 503s", async () => {
    await expect(store(500, { message: "down" }).blocks.hasBlocked(ANNA, ME)).rejects.toMatchObject(
      {
        status: 503,
      },
    );
  });
});
