import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { ChatList, ChatRow, type LastMessage } from "../components/ui/chat-row.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { OfflineBar } from "../components/ui/offline-bar.tsx";
import { SkeletonList } from "../components/ui/skeleton.tsx";
import { TabBar } from "../components/ui/tab-bar.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./chats-screen.module.css";

export const CHATS_STATES = ["default", "loading", "empty", "offline", "error"] as const;
export type ChatsState = (typeof CHATS_STATES)[number];

type MockChat = {
  name: string;
  last: LastMessage;
  time: string;
  unread?: number;
  online?: boolean;
};

const CHATS: MockChat[] = [
  {
    name: "Mexriniso",
    last: { kind: "text", text: "Shall we talk this evening?" },
    time: "09:25",
    unread: 2,
    online: true,
  },
  { name: "Dad", last: { kind: "photo" }, time: "08:10", unread: 1, online: true },
  {
    name: "Oydin opa",
    last: { kind: "text", text: "See you on Sunday!", own: true },
    time: "Yesterday",
  },
  { name: "James", last: { kind: "failed" }, time: "Mon" },
  { name: "Bobur aka", last: { kind: "text", text: "Rahmat, juda yaxshi!" }, time: "Sun" },
  { name: "Nilufar", last: { kind: "voice", duration: "0:16" }, time: "12 Nov" },
];

function Chats() {
  const { go } = useNav();
  return (
    <ChatList label="Chats">
      {CHATS.map((chat) => (
        <ChatRow
          key={chat.name}
          {...chat}
          onClick={() => {
            go({ screen: "chat" });
          }}
        />
      ))}
    </ChatList>
  );
}

function LoadFailed() {
  const { go } = useNav();
  return (
    <div className={styles.error}>
      <Alert kind="error">Couldn't load your chats. Check your connection and try again.</Alert>
      <Button
        variant="secondary"
        icon="retry"
        onClick={() => {
          go({ screen: "chats" }, { replace: true });
        }}
      >
        Try again
      </Button>
    </div>
  );
}

function Body({ state }: { state: ChatsState }) {
  const { go } = useNav();
  if (state === "loading") return <SkeletonList label="Loading chats" />;
  if (state === "error") return <LoadFailed />;
  if (state === "empty") {
    return (
      <EmptyState
        icon="chat"
        title="No chats yet"
        text="Invite someone in your family. They'll read your messages in their language."
        action={
          <Button
            icon="person-plus"
            onClick={() => {
              go({ screen: "new-chat" });
            }}
          >
            Invite someone
          </Button>
        }
      />
    );
  }
  return <Chats />;
}

/** Chats (SPEC 5): header with search and new chat, the chat list, the tab bar. */
export function ChatsScreen({ state = "default" }: { state?: ChatsState }) {
  const { go } = useNav();
  return (
    <main className={styles.screen}>
      <Header
        title="Chats"
        start={<IconButton icon="search" label="Search" />}
        end={
          <IconButton
            icon="compose"
            label="New chat"
            onClick={() => {
              go({ screen: "new-chat" });
            }}
          />
        }
      />
      {state === "offline" && <OfflineBar />}
      <div className={styles.scroll}>
        <Body state={state} />
      </div>
      <TabBar
        current="chats"
        onNavigate={(tab) => {
          go({ screen: tab }, { replace: true });
        }}
      />
    </main>
  );
}
