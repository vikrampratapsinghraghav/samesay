import { useLayoutEffect, useRef, useState } from "react";
import {
  Bubble,
  MessageList,
  type BubbleStatus,
  type VoiceNote,
} from "../components/ui/bubble.tsx";
import { Button } from "../components/ui/button.tsx";
import { ChatHeader } from "../components/ui/chat-header.tsx";
import { Composer } from "../components/ui/composer.tsx";
import { DateChip } from "../components/ui/date-chip.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { LanguageBar } from "../components/ui/language-bar.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { Alert } from "../components/ui/alert.tsx";
import { AttachSheet, type PermissionDenied } from "./attach-sheet.tsx";
import { LoadingHistory } from "./chat-loading.tsx";
import { LOAD_FAILED } from "./chat-copy.ts";
import { LiveChat } from "./live-chat.tsx";
import { ChatSafety } from "./safety-sheets.tsx";
import { PEOPLE } from "../api/mock-data.ts";
import { useApiMode } from "../api/provider.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./chat-screen.module.css";

export const CHAT_STATES = [
  "default",
  "loading",
  "empty",
  "offline",
  "translating",
  "not-sent",
  "translation-off",
  "error",
] as const;
export type ChatState = (typeof CHAT_STATES)[number];

const ME = { language: "English" };
const THEM = { name: "Mexriniso", language: "Oʻzbekcha", status: "online" };
const THEM_PERSON = PEOPLE[0] ?? {
  id: "",
  name: THEM.name,
  username: "mexriniso",
  lang: "uz",
  lastSeenAt: null,
};

type Message = {
  id: string;
  side: "theirs" | "mine";
  /** In English: what I wrote, or their message translated. */
  text: string;
  /** In Oʻzbekcha: what they wrote, or what they read of mine. */
  original: string;
  time?: string;
  status?: BubbleStatus;
  voice?: VoiceNote;
  translating?: boolean;
};

const HISTORY: Message[] = [
  {
    id: "m1",
    side: "theirs",
    text: "Shall we talk this evening?",
    original: "Bugun kechqurun gaplashamizmi?",
    time: "09:25",
  },
  {
    id: "m2",
    side: "mine",
    text: "Yes, after dinner. Around eight?",
    original: "Ha, kechki ovqatdan keyin. Soat sakkizlarda?",
    time: "09:26",
    status: "read",
  },
  {
    id: "m3",
    side: "theirs",
    text: "“Great, I'll wait!”",
    original: "Zoʻr, kutaman!",
    time: "09:27",
    voice: { duration: "0:16" },
  },
];

const PHOTOS_QUESTION = {
  id: "m4",
  side: "mine",
  text: "Did you get the photos?",
  original: "Rasmlarni oldingmi?",
  time: "09:30",
} as const;

const EXTRA: Partial<Record<ChatState, Message[]>> = {
  offline: [{ ...PHOTOS_QUESTION, status: "pending" }],
  translating: [
    { ...PHOTOS_QUESTION, status: "sent" },
    {
      id: "m5",
      side: "theirs",
      text: "",
      original: "Ha, juda chiroyli!",
      time: "09:31",
      translating: true,
    },
  ],
  "not-sent": [
    {
      id: "m6",
      side: "mine",
      text: "See you on Friday then.",
      original: "Unda juma kuni koʻrishamiz.",
      status: "failed",
    },
  ],
};

function doNothing() {
  // Mock screen: sending, calling and picking languages are out of scope.
}

/** With translation off everyone sees what was written, and nothing under it. */
function MessageBubble({
  message,
  first,
  translate,
}: {
  message: Message;
  first: boolean;
  translate: boolean;
}) {
  const { side, time, status, voice, translating } = message;
  const written = side === "theirs" ? message.original : message.text;
  // A message that never sent has no translation yet, so it shows only what was written.
  const showBoth = (translate || translating === true) && status !== "failed";
  return (
    <Bubble
      side={side}
      first={first}
      text={showBoth ? message.text : written}
      {...(showBoth ? { original: message.original, originalLanguage: THEM.language } : {})}
      {...(time ? { time } : {})}
      {...(status ? { status, onRetry: doNothing } : {})}
      {...(voice ? { voice } : {})}
      {...(translating ? { translating } : {})}
    />
  );
}

function Messages({ messages, translate }: { messages: Message[]; translate: boolean }) {
  return (
    <MessageList label={`Messages with ${THEM.name}`} className={styles.messages}>
      <DateChip>Today</DateChip>
      {messages.map((message, i) => (
        <MessageBubble
          key={message.id}
          message={message}
          first={messages[i - 1]?.side !== message.side}
          translate={translate}
        />
      ))}
    </MessageList>
  );
}

function Body({ state, translate }: { state: ChatState; translate: boolean }) {
  if (state === "loading") return <LoadingHistory />;
  if (state === "error")
    return (
      <Alert kind="error" className={styles.alert}>
        {LOAD_FAILED}
      </Alert>
    );
  if (state === "empty") {
    return (
      <EmptyState
        icon="chat"
        title="Say hello"
        text={`Write in ${ME.language}. ${THEM.name} reads it in ${THEM.language}.`}
      />
    );
  }
  return <Messages messages={[...HISTORY, ...(EXTRA[state] ?? [])]} translate={translate} />;
}

type ChatScreenProps = {
  state?: ChatState;
  /** Start with the attach sheet open (gallery). */
  attachOpen?: boolean;
  permissionDenied?: PermissionDenied | undefined;
};

function ChatView({ state = "default", attachOpen = false, permissionDenied }: ChatScreenProps) {
  const { go, back } = useNav();
  const [translate, setTranslate] = useState(state !== "translation-off");
  const [attaching, setAttaching] = useState(attachOpen);
  const [safety, setSafety] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  // Open at the newest message, like every messenger.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state]);

  return (
    <main className={styles.screen}>
      <ChatHeader
        name={THEM.name}
        status={THEM.status}
        online
        onBack={back}
        onVoiceCall={() => {
          go({ screen: "call", state: "voice" });
        }}
        onVideoCall={() => {
          go({ screen: "call", state: "video" });
        }}
        onMore={() => {
          setSafety(true);
        }}
      />
      {state === "offline" && <OfflineBar />}
      <div ref={scroller} className={styles.scroll}>
        <Body state={state} translate={translate} />
      </div>
      <LanguageBar
        className={styles.languageBar}
        writerLanguage={ME.language}
        readerLanguage={THEM.language}
        translate={translate}
        onTranslateChange={setTranslate}
        onPick={doNothing}
      />
      <Composer
        writerLanguage={ME.language}
        onSend={doNothing}
        onAttach={() => {
          setAttaching(true);
        }}
      />
      {attaching && (
        <AttachSheet
          permissionDenied={permissionDenied}
          onClose={() => {
            setAttaching(false);
          }}
        />
      )}
      {safety && (
        <ChatSafety
          person={THEM_PERSON}
          onBlocked={back}
          onClose={() => {
            setSafety(false);
          }}
        />
      )}
    </main>
  );
}

function NoChatOpen() {
  const { go } = useNav();
  return (
    <main className={styles.screen}>
      <EmptyState
        icon="chat"
        title="No chat open"
        text="Pick someone from your chat list to see your messages."
        action={
          <Button
            onClick={() => {
              go({ screen: "chats" }, { replace: true });
            }}
          >
            Go to chats
          </Button>
        }
      />
    </main>
  );
}

/** Chat (SPEC 5): header, messages in both languages, language bar, composer. */
export function ChatScreen(props: ChatScreenProps) {
  const conversationId = useNav().route.params?.conversationId;
  // Opened from the chat list: real data. From the gallery (a state): a fixed look.
  const live = useApiMode() === "live";
  const plain = !props.state && !props.attachOpen;
  if (conversationId && plain) {
    return <LiveChat conversationId={conversationId} />;
  }
  // On real data the sample chat would pass for a real one, so point back to the list.
  if (live && plain) return <NoChatOpen />;
  // A new state starts fresh (translate switch, sheet), even when the gallery reuses the screen.
  return <ChatView key={props.state ?? "default"} {...props} />;
}
