import type { TimelineItem } from "@samesay/contracts";
import { Fragment, useLayoutEffect, useRef, useState } from "react";
import {
  useConversations,
  useMe,
  useSendMessage,
  useTicks,
  useTimeline,
  useTyping,
} from "../api/hooks.ts";
import { useServices } from "../api/provider.tsx";
import { Bubble, MessageList } from "../components/ui/bubble.tsx";
import { ChatHeader } from "../components/ui/chat-header.tsx";
import { Composer } from "../components/ui/composer.tsx";
import { DateChip } from "../components/ui/date-chip.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { LanguageBar } from "../components/ui/language-bar.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { Alert } from "../components/ui/alert.tsx";
import { clockTime, dayLabel } from "../lib/format-time.ts";
import { languageName } from "../lib/languages.ts";
import { useNav } from "../lib/nav.tsx";
import { useOnline } from "../lib/online.ts";
import { AttachSheet } from "./attach-sheet.tsx";
import { ChatSafety } from "./safety-sheets.tsx";
import { LoadingHistory } from "./chat-loading.tsx";
import styles from "./chat-screen.module.css";
import { LOAD_FAILED } from "./chat-copy.ts";
import { bubbleFrom, callLine, type Ticks } from "./view-models.ts";

const timeOf = (item: TimelineItem) =>
  item.kind === "message" ? item.message.createdAt : item.call.createdAt;
const senderOf = (item: TimelineItem) => (item.kind === "message" ? item.message.senderId : null);

function Timeline({
  items,
  myId,
  ticks,
  translate,
  name,
  onResend,
}: {
  items: TimelineItem[];
  myId: string | null;
  ticks: Ticks;
  translate: boolean;
  name: string;
  onResend: (text: string, clientId: string) => void;
}) {
  const oldestFirst = [...items].reverse();
  return (
    <MessageList label={`Messages with ${name}`} className={styles.messages}>
      {oldestFirst.map((item, i) => {
        const prev = oldestFirst[i - 1];
        const day = dayLabel(timeOf(item));
        const newDay = !prev || dayLabel(timeOf(prev)) !== day;
        const key = item.kind === "message" ? item.message.clientId : item.call.id;
        return (
          <Fragment key={key}>
            {newDay && <DateChip>{day}</DateChip>}
            {item.kind === "call" ? (
              <DateChip>{`${callLine(item.call)} · ${clockTime(item.call.createdAt)}`}</DateChip>
            ) : (
              <Bubble
                {...bubbleFrom(item.message, myId, ticks, translate)}
                first={!prev || newDay || senderOf(prev) !== item.message.senderId}
                time={clockTime(item.message.createdAt)}
                onRetry={() => {
                  onResend(item.message.body, item.message.clientId);
                }}
              />
            )}
          </Fragment>
        );
      })}
    </MessageList>
  );
}

/** One chat with real data: history, live messages, ticks, typing, sending and calls. */
export function LiveChat({ conversationId }: { conversationId: string }) {
  const { api, auth } = useServices();
  const { go, back } = useNav();
  const online = useOnline();
  const me = useMe();
  const chat = useConversations().data?.find((c) => c.id === conversationId);
  const timeline = useTimeline(conversationId);
  const ticks = useTicks(conversationId);
  const send = useSendMessage(conversationId);
  const { typing, notifyTyping } = useTyping(conversationId);
  const [translate, setTranslate] = useState(true);
  const [attaching, setAttaching] = useState(false);
  const [safety, setSafety] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const name = chat?.other.name ?? "";
  const theirLanguage = languageName(chat?.other.lang);
  const myLanguage = languageName(me.data?.lang ?? "en");
  const count = timeline.data?.length ?? 0;

  // Keep the newest message in view.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, typing]);

  const call = (type: "audio" | "video") => {
    setCallError(null);
    api.startCall(conversationId, type).then(
      (started) => {
        go({ screen: "call", params: { callId: started.id } });
      },
      (error: unknown) => {
        setCallError(error instanceof Error ? error.message : "Couldn't start the call.");
      },
    );
  };
  const resend = (text: string, clientId: string) => {
    send.mutate({ text, clientId });
  };

  let body;
  if (timeline.isPending) body = <LoadingHistory />;
  else if (timeline.isError)
    body = (
      <Alert kind="error" className={styles.alert}>
        {LOAD_FAILED}
      </Alert>
    );
  else if (timeline.data.length === 0) {
    body = (
      <EmptyState
        icon="chat"
        title="Say hello"
        text={`Write in ${myLanguage}. ${name} reads it in ${theirLanguage}.`}
      />
    );
  } else {
    body = (
      <Timeline
        items={timeline.data}
        myId={auth.userId()}
        ticks={ticks}
        translate={translate}
        name={name}
        onResend={resend}
      />
    );
  }

  return (
    <main className={styles.screen}>
      <ChatHeader
        name={name}
        status={typing ? "typing…" : `Reads ${theirLanguage}`}
        onBack={back}
        onVoiceCall={() => {
          call("audio");
        }}
        onVideoCall={() => {
          call("video");
        }}
        {...(chat
          ? {
              onMore: () => {
                setSafety(true);
              },
            }
          : {})}
      />
      {!online && <OfflineBar />}
      {callError && (
        <Alert kind="error" className={styles.alert}>
          {callError}
        </Alert>
      )}
      <div ref={scroller} className={styles.scroll}>
        {body}
      </div>
      <LanguageBar
        className={styles.languageBar}
        writerLanguage={myLanguage}
        readerLanguage={theirLanguage}
        translate={translate}
        onTranslateChange={setTranslate}
      />
      <Composer
        writerLanguage={myLanguage}
        onSend={(text) => {
          resend(text, crypto.randomUUID());
        }}
        onTyping={notifyTyping}
        onAttach={() => {
          setAttaching(true);
        }}
      />
      {attaching && (
        <AttachSheet
          onClose={() => {
            setAttaching(false);
          }}
        />
      )}
      {safety && chat && (
        <ChatSafety
          person={chat.other}
          onBlocked={back}
          onClose={() => {
            setSafety(false);
          }}
        />
      )}
    </main>
  );
}
