import { PRESENCE_CHANNEL } from "@samesay/contracts";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createSupabaseLiveEvents } from "./supabase-live-events.ts";

/** Just enough of a Realtime channel for presence. */
type FakeChannel = {
  name: string;
  key: string | undefined;
  tracked: unknown[];
  sync?: () => void;
  state: Record<string, unknown[]>;
  removed: boolean;
};

function fakeSupabase() {
  const channels: FakeChannel[] = [];
  const client = {
    channel: (name: string, opts?: { config?: { presence?: { key?: string } } }) => {
      const ch: FakeChannel = {
        name,
        key: opts?.config?.presence?.key,
        tracked: [] as unknown[],
        state: {},
        removed: false,
      };
      channels.push(ch);
      const api = {
        on: (_type: string, _filter: unknown, cb: () => void) => {
          ch.sync = cb;
          return api;
        },
        subscribe: (cb?: (status: string) => void) => {
          cb?.("SUBSCRIBED");
          return api;
        },
        track: (payload: unknown) => {
          ch.tracked.push(payload);
          return Promise.resolve("ok");
        },
        presenceState: () => ch.state,
      };
      return api;
    },
    removeChannel: vi.fn(() => {
      const last = channels.at(-1);
      if (last) last.removed = true;
      return Promise.resolve("ok");
    }),
  };
  return { client: client as unknown as SupabaseClient, channels };
}

describe("presence", () => {
  it("joins the online channel once as me and reports who is online", () => {
    const { client, channels } = fakeSupabase();
    const live = createSupabaseLiveEvents(client, () => "me-id");
    const a = vi.fn();
    const b = vi.fn();
    const stopA = live.onOnline(a);
    const stopB = live.onOnline(b);
    const presence = channels.filter((c) => c.name === PRESENCE_CHANNEL);
    expect(presence).toHaveLength(1);
    expect(presence[0]?.key).toBe("me-id");
    expect(presence[0]?.tracked).toHaveLength(1);

    const ch = presence[0];
    if (!ch?.sync) throw new Error("no sync handler");
    ch.state = { "me-id": [{}], "dad-id": [{}] };
    ch.sync();
    expect(a).toHaveBeenLastCalledWith(new Set(["me-id", "dad-id"]));
    expect(b).toHaveBeenLastCalledWith(new Set(["me-id", "dad-id"]));

    stopA();
    expect(ch.removed).toBe(false);
    stopB();
    expect(ch.removed).toBe(true);
  });

  it("doesn't join while signed out", () => {
    const { client, channels } = fakeSupabase();
    const live = createSupabaseLiveEvents(client, () => null);
    const listener = vi.fn();
    live.onOnline(listener);
    expect(channels).toHaveLength(0);
    expect(listener).toHaveBeenCalledWith(new Set());
  });
});

describe("table watches", () => {
  // Supabase hands back the already-subscribed channel for a repeated name, and adding
  // a listener to it throws ("cannot add postgres_changes callbacks ... after subscribe()").
  it("gives every watch its own channel, so two screens can listen to calls at once", () => {
    const { client, channels } = fakeSupabase();
    const live = createSupabaseLiveEvents(client, () => "me-id");
    live.onCalls(vi.fn());
    live.onCalls(vi.fn());
    live.onMessages("c1", vi.fn());
    live.onMessages("c1", vi.fn());
    const names = channels.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
