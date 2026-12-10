import type { PublicPerson, TimelineItem } from "@samesay/contracts";
import { ME, PEOPLE, minutesAgo, mockCall, mockMessage } from "./mock-data.ts";

export type MockConversation = {
  id: string;
  other: PublicPerson;
  /** Oldest first. */
  items: TimelineItem[];
  unread: number;
  otherDeliveredAt: string | null;
  otherReadAt: string | null;
};

const person = (username: string): PublicPerson => {
  const found = PEOPLE.find((p) => p.username === username);
  if (!found) throw new Error(`mock person ${username} missing`);
  return found;
};

/** The same chats as design-system.html, as API data. */
export function seedConversations(): MockConversation[] {
  const chats: [string, (convId: string, other: PublicPerson) => TimelineItem[], number][] = [
    [
      "mexriniso",
      (c, o) => [
        call(c, o.id, ME.id, "video", "ended", 60 * 5, 24 * 60),
        msg(c, o, o, "Shall we talk this evening?", 40),
        msg(c, ME, o, "Yes, after dinner. Around eight?", 38),
        msg(c, o, o, "Great, I'll wait!", 35),
      ],
      2,
    ],
    [
      "dad",
      (c, o) => [
        call(c, o.id, ME.id, "audio", "missed", 60 * 6),
        msg(c, o, o, "How are you?", 120),
      ],
      1,
    ],
    [
      "oydin",
      (c, o) => [
        call(c, ME.id, o.id, "video", "ended", 60 * 30, 8 * 60),
        msg(c, ME, o, "See you on Sunday!", 60 * 24),
      ],
      0,
    ],
    [
      "james",
      (c, o) => [
        call(c, ME.id, o.id, "audio", "missed", 60 * 60),
        msg(c, ME, o, "Thank you!", 60 * 50, { translationStatus: "failed" }),
      ],
      0,
    ],
    ["bobur", (c, o) => [msg(c, o, o, "Rahmat, juda yaxshi!", 60 * 72)], 0],
    [
      "nilufar",
      (c, o) => [
        { kind: "call", call: mockCall(c, o.id, ME.id, "audio", "missed", minutesAgo(60 * 96)) },
      ],
      0,
    ],
  ];
  return chats.map(([username, build, unread], i) => {
    const conversationId = `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    const other = person(username);
    return {
      id: conversationId,
      other,
      items: build(conversationId, other),
      unread,
      otherDeliveredAt: minutesAgo(30),
      otherReadAt: minutesAgo(30),
    };
  });
}

function call(
  conversationId: string,
  callerId: string,
  calleeId: string,
  type: "audio" | "video",
  state: "ended" | "missed",
  minutes: number,
  seconds: number | null = null,
): TimelineItem {
  return {
    kind: "call",
    call: mockCall(conversationId, callerId, calleeId, type, state, minutesAgo(minutes), seconds),
  };
}

function msg(
  conversationId: string,
  sender: { id: string; lang: string },
  other: PublicPerson,
  text: string,
  minutes: number,
  extra: Parameters<typeof mockMessage>[5] = {},
): TimelineItem {
  // The reader of my messages is them; the reader of theirs is me.
  const readerLang = sender.id === ME.id ? other.lang : ME.lang;
  const body = sender.lang === "uz" ? uzbekOf(text) : text;
  const message = mockMessage(conversationId, sender, readerLang, body, minutesAgo(minutes), extra);
  if (extra.translationStatus === "failed") {
    return { kind: "message", message: { ...message, translation: null, translationLang: null } };
  }
  return { kind: "message", message };
}

/** Seeds are written in English; their side wrote Uzbek. */
function uzbekOf(text: string): string {
  const pairs: Record<string, string> = {
    "Shall we talk this evening?": "Bugun kechqurun gaplashamizmi?",
    "Great, I'll wait!": "Zoʻr, kutaman!",
    "How are you?": "Qalaysiz?",
  };
  return pairs[text] ?? text;
}
