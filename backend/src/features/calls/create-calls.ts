import type { CallStore, StoredCall } from "../../data/call-store.js";
import type { ProfileStore } from "../../data/profile-store.js";
import type { Logger } from "../../lib/logger.js";
import type { CallTokens } from "../../services/livekit-token.js";
import type { Ringer } from "../../domain/ringer.js";
import { createActOnCall } from "./act-on-call.js";
import { createGetCall } from "./get-call.js";
import { createJoinCall } from "./join-call.js";
import { createListCalls } from "./list-calls.js";
import { createRoomEnded } from "./room-ended.js";
import { createStartCall } from "./start-call.js";
import { createSweepCalls } from "./sweep-calls.js";

/** Every call use case, wired to one store, ringer and LiveKit token maker. */
export function createCalls({
  store,
  people,
  ringer,
  tokens,
  onAccepted,
  onFinished,
  logger,
  now = () => new Date(),
}: {
  store: CallStore;
  /** Names for the call history. */
  people: ProfileStore["people"];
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
    list: createListCalls({ store, people }),
    sweep: createSweepCalls({ store, act, now, ...log }),
    roomEnded: createRoomEnded({ store, act }),
  };
}

export type Calls = ReturnType<typeof createCalls>;
