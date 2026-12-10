import type { PublicCall } from "@samesay/contracts";
import { callStatus, isLive } from "./call-words.ts";

const ME = "11111111-1111-4111-8111-111111111111";
const call = (state: PublicCall["state"], callerId = ME, seconds: number | null = null) =>
  ({ state, callerId, seconds }) as Pick<
    PublicCall,
    "state" | "callerId" | "seconds"
  > as PublicCall;

const status = (c: PublicCall, room = "connected", elapsed: number | null = 65) =>
  callStatus({ call: c, me: ME, elapsed, room });

describe("callStatus", () => {
  it("rings, connects and counts", () => {
    expect(status(call("ringing"))).toBe("Ringing…");
    expect(status(call("ringing", "other"))).toBe("Incoming call…");
    expect(status(call("accepted"), "connecting")).toBe("Connecting…");
    expect(status(call("accepted"), "connected", null)).toBe("Connecting…");
    expect(status(call("accepted"), "reconnecting")).toBe("Reconnecting…");
    expect(status(call("accepted"))).toBe("1:05");
  });

  it("says how it ended", () => {
    expect(status(call("ended", ME, 125))).toBe("Call ended · 2:05");
    expect(status(call("ended"))).toBe("Call ended · 0:00");
    expect(status(call("missed"))).toBe("No answer");
    expect(status(call("missed", "other"))).toBe("Missed call");
    expect(status(call("declined"))).toBe("Declined");
    expect(status(call("busy"))).toBe("Busy on another call");
    expect(status(call("cancelled"))).toBe("Cancelled");
  });
});

describe("isLive", () => {
  it("is true while ringing or answered", () => {
    expect(isLive(call("ringing"))).toBe(true);
    expect(isLive(call("accepted"))).toBe(true);
    expect(isLive(call("ended"))).toBe(false);
  });
});
