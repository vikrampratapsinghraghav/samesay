import type { PublicCall, PublicMessage, TimelineItem } from "@samesay/contracts";
import { timelineRows } from "./timeline-rows.ts";

const ME = "00000000-0000-4000-8000-000000000001";
const THEM = "00000000-0000-4000-8000-000000000011";
const CHAT = "00000000-0000-4000-8000-000000000099";
const NOW = new Date("2026-12-10T12:00:00");
const TICKS = { lastDeliveredAt: null, lastReadAt: null };

const message = (
  id: string,
  createdAt: string,
  over: Partial<PublicMessage> = {},
): TimelineItem => ({
  kind: "message",
  message: {
    id,
    conversationId: CHAT,
    senderId: THEM,
    clientId: id,
    body: "Salom",
    lang: "uz",
    translation: "Hello",
    translationLang: "en",
    translationStatus: "done",
    createdAt,
    ...over,
  },
});

const call: PublicCall = {
  id: "00000000-0000-4000-8000-0000000000c1",
  code: "abc",
  conversationId: CHAT,
  callerId: ME,
  calleeId: THEM,
  type: "audio",
  state: "missed",
  seconds: null,
  createdAt: new Date("2026-12-10T09:00:00").toISOString(),
  ringExpiresAt: new Date("2026-12-10T09:01:00").toISOString(),
  answeredAt: null,
  callerJoinedAt: null,
  calleeJoinedAt: null,
  endedAt: null,
};

describe("timelineRows", () => {
  it("puts a day chip after the oldest item of each day (drawn above it)", () => {
    const rows = timelineRows(
      [
        message("a", new Date("2026-12-10T10:00:00").toISOString()),
        { kind: "call", call },
        message("b", new Date("2026-12-09T10:00:00").toISOString()),
      ],
      ME,
      TICKS,
      { now: NOW },
    );
    expect(
      rows.map((r) => (r.kind === "message" ? r.key : r.kind === "day" ? r.label : "call")),
    ).toEqual(["m:a", "call", "Today", "m:b", "Yesterday"]);
    const callRow = rows[1];
    expect(callRow?.kind === "call" ? callRow.label : "").toMatch(/^Missed call/);
  });

  it("knows what Try again should do", () => {
    const at = new Date("2026-12-10T10:00:00").toISOString();
    const unsent = message("u", at, { senderId: ME });
    if (unsent.kind === "message") Object.assign(unsent.message, { local: "unsent" });
    const untranslated = message("t", at, { senderId: ME, translationStatus: "failed" });
    const rows = timelineRows([unsent, untranslated, message("x", at)], ME, TICKS, { now: NOW });
    const retries = rows.flatMap((r) => (r.kind === "message" ? [r.retry] : []));
    expect(retries).toEqual(["resend", "retranslate", null]);
  });

  it("shows what was written when translation is off", () => {
    const rows = timelineRows([message("a", NOW.toISOString())], ME, TICKS, { translate: false });
    expect(rows[0]).toMatchObject({ bubble: { text: "Salom" } });
  });
});
