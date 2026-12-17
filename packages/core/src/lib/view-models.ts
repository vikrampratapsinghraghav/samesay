import type { PublicCall, PublicConversation, PublicMessage } from "@samesay/contracts";
import type { CallHistoryItem } from "../api/endpoints.ts";
import type { LocalMessage } from "../queries/chats.ts";
import { listTime } from "./format-time.ts";
import { languageName } from "./languages.ts";

/** How far a message of mine got: drawn as ticks, a spinner or Try again. */
export type BubbleStatus = "pending" | "sent" | "read" | "failed";
/** How a call in the Calls tab went, from my side. */
export type CallDirection = "incoming" | "outgoing" | "no-answer" | "missed";
/** The preview under a chat's name in the chat list. */
export type LastMessage =
  | { kind: "text"; text: string; own?: boolean }
  | { kind: "voice"; duration: string; own?: boolean }
  | { kind: "photo"; own?: boolean }
  | { kind: "failed" };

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

/** A Calls-tab row from GET /api/calls: incoming when you were called. */
export function callRowFrom({ call, other }: CallHistoryItem, myId: string | null) {
  const incoming = call.calleeId === myId;
  const answered = call.state === "ended" || call.state === "accepted";
  let direction: CallDirection;
  if (incoming) direction = call.state === "missed" ? "missed" : "incoming";
  else direction = answered ? "outgoing" : "no-answer";
  const minutes = call.seconds ? Math.max(1, Math.round(call.seconds / 60)) : null;
  return {
    id: call.conversationId,
    key: call.id,
    name: other.name,
    direction,
    media: call.type === "video" ? ("video" as const) : ("voice" as const),
    ...(answered && minutes ? { duration: `${String(minutes)} min` } : {}),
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
      // Saved, but the translation failed: Try again translates it (never sends it twice).
      ...(local.local === undefined && message.translationStatus === "failed"
        ? { status: "failed" as const, failedLabel: "Not translated" }
        : { status: statusOf(local, ticks) }),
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
