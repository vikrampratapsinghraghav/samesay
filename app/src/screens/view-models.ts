import type { PublicCall, PublicConversation, PublicMessage } from "@samesay/contracts";
import type { LocalMessage } from "../api/hooks.ts";
import type { BubbleStatus } from "../components/ui/bubble.tsx";
import type { CallDirection } from "../components/ui/call-row.tsx";
import type { LastMessage } from "../components/ui/chat-row.tsx";
import { listTime } from "../lib/format-time.ts";
import { languageName } from "../lib/languages.ts";

const CALL_WORDS: Record<PublicCall["state"], string> = {
  ringing: "Calling…",
  accepted: "On a call",
  ended: "Call",
  missed: "Missed call",
  declined: "Declined call",
  busy: "Busy",
  cancelled: "Cancelled call",
};

/** One chat-list row from the API's conversation. */
export function chatRowFrom(c: PublicConversation, myId: string | null) {
  let last: LastMessage = { kind: "text", text: "Say hello" };
  if (c.lastMessage) {
    const own = c.lastMessage.senderId === myId;
    // Theirs in my language when translated; mine as I wrote it.
    last = {
      kind: "text",
      text: own ? c.lastMessage.body : (c.lastMessage.translation ?? c.lastMessage.body),
      own,
    };
  } else if (c.lastCall) {
    last = {
      kind: "text",
      text: `${c.lastCall.type === "video" ? "Video" : "Voice"} · ${CALL_WORDS[c.lastCall.state]}`,
    };
  }
  return {
    id: c.id,
    name: c.other.name,
    last,
    time: listTime(c.lastAt),
    ...(c.unread > 0 ? { unread: c.unread } : {}),
  };
}

/**
 * A Calls-tab row from a conversation's last call. The API doesn't say who rang whom yet
 * (asked for callerId), so only missed / not answered / answered are told apart.
 */
export function callRowFrom(c: PublicConversation) {
  if (!c.lastCall) return null;
  const { state, type } = c.lastCall;
  const direction: CallDirection =
    state === "missed"
      ? "missed"
      : state === "ended" || state === "accepted"
        ? "outgoing"
        : "no-answer";
  return {
    id: c.id,
    name: c.other.name,
    direction,
    media: type === "video" ? ("video" as const) : ("voice" as const),
  };
}

/** Delivered / read marks of the other person, from Realtime. */
export type Ticks = { lastDeliveredAt: string | null; lastReadAt: string | null };

function statusOf(message: LocalMessage, ticks: Ticks): BubbleStatus {
  if (message.local === "unsent") return "failed";
  if (message.local === "sending") return "pending";
  const reached = (mark: string | null) => mark !== null && mark >= message.createdAt;
  return reached(ticks.lastReadAt) || reached(ticks.lastDeliveredAt) ? "read" : "sent";
}

/**
 * Bubble props for one message (SPEC 4.10): the reader's language on top, the other underneath.
 * Mine: what I wrote, then what they read. Theirs: the translation, then what they wrote.
 */
export function bubbleFrom(
  message: LocalMessage | PublicMessage,
  myId: string | null,
  ticks: Ticks,
  translate = true,
) {
  const mine = message.senderId === myId;
  const local = message as LocalMessage;
  // Translation switched off: everyone sees what was written, nothing under it.
  const translated =
    translate && message.translationStatus === "done" && message.translation !== null;
  if (mine) {
    return {
      side: "mine" as const,
      text: message.body,
      ...(translated
        ? {
            original: message.translation ?? "",
            originalLanguage: languageName(message.translationLang),
          }
        : {}),
      status: statusOf(local, ticks),
    };
  }
  if (translate && message.translationStatus === "pending") {
    return {
      side: "theirs" as const,
      original: message.body,
      originalLanguage: languageName(message.lang),
      translating: true,
    };
  }
  return {
    side: "theirs" as const,
    text: translated ? (message.translation ?? "") : message.body,
    ...(translated ? { original: message.body, originalLanguage: languageName(message.lang) } : {}),
  };
}

/** "Missed voice call", "Video call · 4:31": a call in the chat timeline. */
export function callLine(call: PublicCall): string {
  const kind = call.type === "video" ? "video call" : "voice call";
  if (call.state === "ended" && call.seconds !== null) {
    const minutes = Math.max(1, Math.round(call.seconds / 60));
    return `${kind[0]?.toUpperCase() ?? ""}${kind.slice(1)} · ${String(minutes)} min`;
  }
  return `${CALL_WORDS[call.state]} (${kind})`;
}
