import {
  useConversations,
  useRetryTranslation,
  useSendMessage,
  useServices,
  useTicks,
  useTimeline,
} from "@samesay/core";
import { useMemo, useState } from "react";
import { usePorts } from "../../../platform/index.ts";
import { timelineRows, type TimelineRow } from "../model/timeline-rows.ts";

type MessageRow = Extract<TimelineRow, { kind: "message" }>;

/** One chat's messages: history and live updates as rows, sending, and Try again. */
export function useThread(conversationId: string) {
  const { auth } = useServices();
  const { newId, haptics } = usePorts();
  const chat = useConversations().data?.find((c) => c.id === conversationId);
  const timeline = useTimeline(conversationId);
  const ticks = useTicks(conversationId);
  const sender = useSendMessage(conversationId);
  const retranslate = useRetryTranslation(conversationId);
  const [translate, setTranslate] = useState(true);
  const myId = auth.userId();
  const rows = useMemo(
    () => timelineRows(timeline.data ?? [], myId, ticks, { translate }),
    [timeline.data, myId, ticks, translate],
  );
  const send = (text: string) => {
    haptics.tap();
    sender.mutate({ text, clientId: newId() });
  };
  // Never reached the server: send it again with the same clientId. Saved: translate it again.
  const retry = (row: MessageRow) => {
    if (row.retry === "resend") {
      sender.mutate({ text: row.message.body, clientId: row.message.clientId });
    } else if (row.retry === "retranslate") {
      retranslate.mutate(row.message.id);
    }
  };
  return {
    chat,
    timeline,
    rows,
    translate,
    setTranslate,
    send,
    retry,
    retryError: retranslate.error?.message ?? null,
  };
}
