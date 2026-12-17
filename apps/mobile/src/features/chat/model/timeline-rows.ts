import {
  bubbleFrom,
  callLine,
  clockTime,
  dayLabel,
  type LocalMessage,
  type Ticks,
} from "@samesay/core";
import type { TimelineItem } from "@samesay/contracts";
import type { BubbleProps } from "../../../ui/index.ts";

/** What Try again does: send again (never reached the server) or translate again (saved). */
export type RetryKind = "resend" | "retranslate";

export type TimelineRow =
  | { kind: "day"; key: string; label: string }
  | { kind: "call"; key: string; label: string }
  | {
      kind: "message";
      key: string;
      message: LocalMessage;
      bubble: BubbleProps;
      retry: RetryKind | null;
    };

const timeOf = (item: TimelineItem) =>
  item.kind === "message" ? item.message.createdAt : item.call.createdAt;

function rowOf(
  item: TimelineItem,
  myId: string | null,
  ticks: Ticks,
  translate: boolean,
): TimelineRow {
  if (item.kind === "call") {
    return {
      kind: "call",
      key: `c:${item.call.id}`,
      label: `${callLine(item.call)} · ${clockTime(item.call.createdAt)}`,
    };
  }
  const message: LocalMessage = item.message;
  const bubble: BubbleProps = {
    ...bubbleFrom(message, myId, ticks, translate),
    time: clockTime(message.createdAt),
  };
  let retry: RetryKind | null = null;
  if (bubble.status === "failed") retry = message.local === "unsent" ? "resend" : "retranslate";
  return { kind: "message", key: `m:${message.clientId}`, message, bubble, retry };
}

/**
 * Rows for a chat drawn bottom-up (an inverted list): newest first, with a day chip after the
 * oldest item of each day so it shows above that day.
 */
export function timelineRows(
  items: TimelineItem[],
  myId: string | null,
  ticks: Ticks,
  { translate = true, now = new Date() }: { translate?: boolean; now?: Date } = {},
): TimelineRow[] {
  const rows: TimelineRow[] = [];
  items.forEach((item, i) => {
    rows.push(rowOf(item, myId, ticks, translate));
    const older = items[i + 1];
    const day = dayLabel(timeOf(item), now);
    if (!older || dayLabel(timeOf(older), now) !== day) {
      rows.push({ kind: "day", key: `d:${timeOf(item)}`, label: day });
    }
  });
  return rows;
}
