import type { CallStore, StoredCall } from "../../data/call-store.js";
import { createMemoryCallStore } from "../../data/memory-call-store.js";
import type { Logger } from "../../lib/logger.js";
import type { CallTokens } from "../../services/livekit-token.js";
import { realtimeOnlyRinger, type Ringer } from "../../services/ringer.js";
import { createActOnCall } from "./act-on-call.js";
import { createGetCall } from "./get-call.js";
import { createJoinCall } from "./join-call.js";
import { createRoomEnded } from "./room-ended.js";
import { createStartCall } from "./start-call.js";
import { createSweepCalls } from "./sweep-calls.js";

/** Every call use case, wired to one store, ringer and LiveKit token maker. */
export function createCalls({
  store,
  ringer,
  tokens,
  onAccepted,
  onFinished,
  logger,
  now = () => new Date(),
}: {
  store: CallStore;
  ringer: Ringer;
  tokens: CallTokens | undefined;
  /** Starts the translator for an answered call; never rejects. */
  onAccepted?: (call: StoredCall) => Promise<void>;
  /** Closes the LiveKit room of a finished call; never rejects. */
  onFinished?: (call: StoredCall) => Promise<void>;
  /** Call events (ids and states only). */
  logger?: Logger;
  now?: () => Date;
}) {
  const log = logger ? { logger } : {};
  const act = createActOnCall({
    store,
    ringer,
    now,
    ...(onAccepted ? { onAccepted } : {}),
    ...(onFinished ? { onFinished } : {}),
    ...log,
  });
  return {
    start: createStartCall({ store, ringer, ...log }),
    act,
    join: createJoinCall({ store, tokens, now, ...log }),
    get: createGetCall({ store, act, now }),
    sweep: createSweepCalls({ store, act, now, ...log }),
    roomEnded: createRoomEnded({ store, act }),
  };
}

export type Calls = ReturnType<typeof createCalls>;

/**
 * Calls kept in memory, for local runs without Supabase and for API tests. Ringing reaches open
 * apps only; joining needs real LiveKit tokens, so without them it answers 503.
 */
export function createInMemoryCalls({
  members,
  tokens,
  now = () => new Date(),
}: {
  members: Record<string, readonly [string, string]>;
  tokens?: CallTokens;
  now?: () => Date;
}): Calls {
  return createCalls({
    store: createMemoryCallStore({ members, now }),
    ringer: realtimeOnlyRinger,
    tokens,
    now,
  });
}
