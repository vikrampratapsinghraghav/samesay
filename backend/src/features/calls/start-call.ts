import { randomInt } from "node:crypto";
import type { CallStore, StoredCall } from "../../data/call-store.js";
import { RING_LIMIT_PER_HOUR, RING_MS } from "../../domain/call-state.js";
import type { Logger } from "../../lib/logger.js";
import type { Ringer } from "../../services/ringer.js";
import { ringTarget } from "./call-view.js";

// No look-alikes (0/o, 1/l/i) so a code read aloud is unambiguous.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function newCallCode(): string {
  return `c-${Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;
}

/**
 * Starts a call in a conversation. The database decides between a new ringing call, the call
 * already ringing between the two (both pressed Call), or a busy record. Only a new ringing
 * call rings the other person.
 */
export function createStartCall({
  store,
  ringer,
  newCode = newCallCode,
  logger,
}: {
  store: CallStore;
  ringer: Ringer;
  newCode?: () => string;
  logger?: Logger;
}) {
  return async (input: {
    callerId: string;
    conversationId: string;
    type: "audio" | "video";
  }): Promise<{ call: StoredCall; created: boolean }> => {
    const code = newCode();
    const call = await store.start({
      ...input,
      code,
      ringSeconds: RING_MS / 1000,
      ringLimit: RING_LIMIT_PER_HOUR,
    });
    const created = call.code === code;
    logger?.info(created ? "call started" : "call merged", {
      callId: call.id,
      type: call.type,
      state: call.state,
    });
    if (created && call.state === "ringing") await ringer.ring(ringTarget(call));
    return { call, created };
  };
}
