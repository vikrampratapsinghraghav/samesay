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

/**
 * Behaves like supabase-js: `channel(name)` hands back the existing channel for a name already in
 * use, and adding a listener after `subscribe()` throws (the live Calls-screen crash).
 */
function strictSupabase() {
  type Channel = { topic: string; subscribed: boolean; handlers: ((p: unknown) => void)[] };
  const open = new Map<string, Channel>();
  const client = {
    channel: (name: string) => {
      const topic = `realtime:${name}`;
      const ch = open.get(topic) ?? { topic, subscribed: false, handlers: [] };
      open.set(topic, ch);
      const api = {
        on: (_type: string, _filter: unknown, cb: (p: unknown) => void) => {
          if (ch.subscribed) {
            throw new Error(
              `cannot add postgres_changes callbacks for ${topic} after subscribe().`,
            );
          }
          ch.handlers.push(cb);
          return api;
        },
        subscribe: () => {
          ch.subscribed = true;
          return api;
        },
        topic,
      };
      return api;
    },
    removeChannel: vi.fn((api: { topic: string }) => {
      open.delete(api.topic);
      return Promise.resolve("ok");
    }),
  };
  const emit = (row: unknown) => {
    for (const ch of open.values()) for (const h of ch.handlers) h({ new: row });
  };
  return { client: client as unknown as SupabaseClient, open, emit };
}

describe("table watchers", () => {
  it("lets two screens watch calls at the same time", () => {
    const { client, open } = strictSupabase();
    const live = createSupabaseLiveEvents(client, () => "me-id");
    const stopIncoming = live.onCalls(vi.fn());
    expect(() => live.onCalls(vi.fn())).not.toThrow();
    expect(open.size).toBe(2);
    stopIncoming();
    expect(open.size).toBe(1);
  });

  it("lets two listeners watch members and the same chat's messages", () => {
    const { client } = strictSupabase();
    const live = createSupabaseLiveEvents(client, () => "me-id");
    live.onMembers(vi.fn());
    expect(() => live.onMembers(vi.fn())).not.toThrow();
    live.onMessages("c1", vi.fn());
    expect(() => live.onMessages("c1", vi.fn())).not.toThrow();
  });
});
