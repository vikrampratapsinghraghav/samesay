import { duration } from "@samesay/core";
import type { PublicCall } from "@samesay/contracts";

/** Is the call still going (ringing or answered)? */
export const isLive = (call: PublicCall) => call.state === "ringing" || call.state === "accepted";

/** The line under their name on the call screen. */
export function callStatus({
  call,
  me,
  elapsed,
  room,
}: {
  call: PublicCall;
  me: string | null;
  elapsed: number | null;
  room: string;
}): string {
  const mine = call.callerId === me;
  switch (call.state) {
    case "ringing":
      return mine ? "Ringing…" : "Incoming call…";
    case "accepted":
      if (room === "reconnecting") return "Reconnecting…";
      if (room !== "connected" || elapsed === null) return "Connecting…";
      return duration(elapsed);
    case "ended":
      return `Call ended · ${duration(call.seconds ?? 0)}`;
    case "missed":
      return mine ? "No answer" : "Missed call";
    case "declined":
      return "Declined";
    case "busy":
      return "Busy on another call";
    case "cancelled":
      return "Cancelled";
  }
}
