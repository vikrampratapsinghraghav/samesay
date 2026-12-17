import { useFeatures } from "@samesay/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { usePlaceCall } from "../../../app-shell/index.ts";
import { useOnline } from "../../../platform/index.ts";
import {
  Banner,
  Composer,
  EmptyState,
  Loading,
  Screen,
  ScreenError,
  SPACE,
} from "../../../ui/index.ts";
import { ChatSafety } from "../components/chat-safety.tsx";
import { ThreadHeader } from "../components/thread-header.tsx";
import { TimelineList } from "../components/timeline-list.tsx";
import { useChatHeader } from "../hooks/use-chat-header.ts";
import { useThread } from "../hooks/use-thread.ts";
import { OFFLINE } from "./chats-screen.tsx";

const LOAD_FAILED = "Couldn't load this chat. Check your connection and try again.";
export const TRANSLATION_PAUSED = "Translation is paused for now. Messages send as written.";

/** One chat: history and live messages in both languages, typing, ticks, and the composer. */
export function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const thread = useThread(id);
  const header = useChatHeader(id, thread.chat);
  const calling = usePlaceCall();
  const safety = useSafety(thread.chat?.other, () => {
    router.back();
  });
  return (
    <Screen padded={false}>
      <ThreadHeader
        name={header.name}
        status={header.status}
        online={header.online}
        translate={thread.translate}
        onBack={() => {
          router.back();
        }}
        onToggleTranslate={() => {
          thread.setTranslate(!thread.translate);
        }}
        onMore={safety.open}
        onCall={
          thread.chat
            ? (type) => {
                calling.place(id, header.name, type);
              }
            : undefined
        }
      />
      <Notices retryError={thread.retryError ?? calling.error} />
      <View style={styles.body}>
        <ThreadBody thread={thread} name={header.name} hint={helloHint(header)} />
      </View>
      <Composer
        placeholder={`Write in ${header.myLanguage}`}
        onSend={thread.send}
        onTyping={header.notifyTyping}
      />
      {safety.sheet}
    </Screen>
  );
}

/** The block and report sheet for the other person, once the chat has loaded. */
function useSafety(other: { id: string; name: string } | undefined, onBlocked: () => void) {
  const [visible, setVisible] = useState(false);
  if (!other) return { open: undefined, sheet: null };
  return {
    open: () => {
      setVisible(true);
    },
    sheet: (
      <ChatSafety
        person={{ id: other.id, name: other.name }}
        visible={visible}
        onBlocked={() => {
          setVisible(false);
          onBlocked();
        }}
        onClose={() => {
          setVisible(false);
        }}
      />
    ),
  };
}

const helloHint = (h: { myLanguage: string; name: string; theirLanguage: string }) =>
  `Write in ${h.myLanguage}. ${h.name || "They"} reads it in ${h.theirLanguage}.`;

function Notices({ retryError }: { retryError: string | null }) {
  const online = useOnline();
  const features = useFeatures().data;
  const notes = [
    online ? null : OFFLINE,
    features?.translation === false ? TRANSLATION_PAUSED : null,
  ].filter((n): n is string => n !== null);
  if (notes.length === 0 && !retryError) return null;
  return (
    <View style={styles.notices}>
      {notes.map((note) => (
        <Banner key={note} message={note} />
      ))}
      {retryError ? <Banner kind="error" message={retryError} /> : null}
    </View>
  );
}

function ThreadBody({
  thread,
  name,
  hint,
}: {
  thread: ReturnType<typeof useThread>;
  name: string;
  hint: string;
}) {
  if (thread.timeline.isPending) return <Loading label="Loading messages" />;
  if (thread.timeline.isError) {
    return <ScreenError message={LOAD_FAILED} onRetry={() => void thread.timeline.refetch()} />;
  }
  if (thread.rows.length === 0) {
    return <EmptyState icon="chatbubble-ellipses-outline" title="Say hello" body={hint} />;
  }
  return <TimelineList rows={thread.rows} label={`Messages with ${name}`} onRetry={thread.retry} />;
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  notices: { paddingHorizontal: SPACE.s4, paddingTop: SPACE.s2, gap: SPACE.s2 },
});
