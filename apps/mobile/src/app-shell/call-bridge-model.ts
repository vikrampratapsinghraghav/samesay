import type { PublicCall } from "@samesay/contracts";
import type { EndReason } from "../platform/index.ts";

/** The API action that ends a call from your side, or null once it's over. */
export function endActionFor(call: PublicCall, me: string): "decline" | "cancel" | "end" | null {
  if (call.state === "accepted") return "end";
  if (call.state !== "ringing") return null;
  return call.callerId === me ? "cancel" : "decline";
}

/** What the phone's call screen should hear about a call that changed. */
export type CallKitUpdate =
  { kind: "connected" } | { kind: "ended"; reason: EndReason } | { kind: "ring" } | null;

/**
 * Keeps CallKit in step with the backend: ring a new incoming call, mark your outgoing call
 * answered, stop a call answered on your other phone, and end a call that finished.
 */
export function callKitUpdate(call: PublicCall, me: string, answeredHere: boolean): CallKitUpdate {
  const mine = call.callerId === me;
  switch (call.state) {
    case "ringing":
      return mine ? null : { kind: "ring" };
    case "accepted":
      if (mine) return { kind: "connected" };
      return answeredHere ? null : { kind: "ended", reason: "answered-elsewhere" };
    case "missed":
      return { kind: "ended", reason: "unanswered" };
    default:
      return { kind: "ended", reason: "remote" };
  }
}

/** Why answering from CallKit failed, for its call screen. */
export function answerFailure(status: number | null): EndReason {
  if (status === 409) return "answered-elsewhere";
  if (status === 410) return "remote";
  return "failed";
}
