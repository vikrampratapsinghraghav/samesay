import type { PublicCall, PublicMessage } from "@samesay/contracts";

/** A conversation_members row change: the other person's ticks. */
export type MemberUpdate = {
  conversationId: string;
  userId: string;
  lastDeliveredAt: string | null;
  lastReadAt: string | null;
};

export type Unsubscribe = () => void;

/**
 * Live updates (docs/api/API.md "Live updates"). The Supabase implementation listens to
 * Realtime; the mock one is fed by the mock backend. Screens only see this.
 */
export type LiveEvents = {
  onMessages: (conversationId: string, listener: (message: PublicMessage) => void) => Unsubscribe;
  onMembers: (listener: (update: MemberUpdate) => void) => Unsubscribe;
  onCalls: (listener: (call: PublicCall) => void) => Unsubscribe;
  /** Who is online now (Realtime presence); called at once and on every change. */
  onOnline: (listener: (userIds: ReadonlySet<string>) => void) => Unsubscribe;
  /** "typing…" broadcast in one chat: `send` while typing, `listener` gets the typist's id. */
  typing: (
    conversationId: string,
    listener: (userId: string) => void,
  ) => { send: () => void; stop: Unsubscribe };
};

/** A tiny typed event hub, used by the mock backend. */
export class Hub<Events extends Record<string, unknown>> {
  private readonly listeners = new Map<keyof Events, Set<(payload: never) => void>>();

  on<K extends keyof Events>(event: K, listener: (payload: Events[K]) => void): Unsubscribe {
    const set = this.listeners.get(event) ?? new Set();
    set.add(listener);
    this.listeners.set(event, set);
    return () => {
      set.delete(listener);
    };
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    for (const listener of this.listeners.get(event) ?? [])
      (listener as (p: Events[K]) => void)(payload);
  }
}
