import { callRowFrom, listTime, useCalls, useServices, type CallDirection } from "@samesay/core";

const DIRECTION_WORDS: Record<CallDirection, string> = {
  incoming: "Incoming",
  outgoing: "Outgoing",
  "no-answer": "No answer",
  missed: "Missed",
};

/** One row of the Calls tab, ready to draw. */
export type CallHistoryRow = {
  key: string;
  conversationId: string;
  name: string;
  missed: boolean;
  type: "audio" | "video";
  /** "Missed · Video", "Outgoing · Voice · 3 min". */
  detail: string;
  time: string;
};

/** Recent calls across every chat, newest first, refreshed when a call changes. */
export function useCallHistory(now = new Date()) {
  const { auth } = useServices();
  const query = useCalls();
  const rows: CallHistoryRow[] = (query.data ?? []).map((item) => {
    const row = callRowFrom(item, auth.userId());
    const parts = [DIRECTION_WORDS[row.direction], row.media === "video" ? "Video" : "Voice"];
    if (row.duration) parts.push(row.duration);
    return {
      key: row.key,
      conversationId: row.id,
      name: row.name,
      missed: row.direction === "missed",
      type: item.call.type,
      detail: parts.join(" · "),
      time: listTime(item.call.createdAt, now),
    };
  });
  return { query, rows };
}
