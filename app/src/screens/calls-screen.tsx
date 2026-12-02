import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { CallRow, type CallDirection } from "../components/ui/call-row.tsx";
import { ChatList } from "../components/ui/chat-row.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { SkeletonList } from "../components/ui/skeleton.tsx";
import { TabBar } from "../components/ui/tab-bar.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./calls-screen.module.css";

export const CALLS_STATES = ["default", "loading", "empty", "error"] as const;
export type CallsState = (typeof CALLS_STATES)[number];

type MockCall = {
  name: string;
  direction: CallDirection;
  duration?: string;
  media?: "voice" | "video";
};

const CALLS: MockCall[] = [
  { name: "Mexriniso", direction: "incoming", duration: "24 min" },
  { name: "Dad", direction: "missed" },
  { name: "Oydin opa", direction: "outgoing", duration: "8 min", media: "video" },
  { name: "James", direction: "no-answer" },
];

function Calls() {
  const { go } = useNav();
  return (
    <ChatList label="Recent calls">
      {CALLS.map((call) => (
        <CallRow
          key={call.name}
          {...call}
          onCallBack={() => {
            go({ screen: "call", state: call.media === "video" ? "video" : "voice" });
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
      <Alert kind="error">Couldn't load your calls. Check your connection and try again.</Alert>
      <Button
        variant="secondary"
        icon="retry"
        onClick={() => {
          go({ screen: "calls" }, { replace: true });
        }}
      >
        Try again
      </Button>
    </div>
  );
}

function Body({ state }: { state: CallsState }) {
  const { go } = useNav();
  if (state === "loading") return <SkeletonList label="Loading calls" />;
  if (state === "error") return <LoadFailed />;
  if (state === "empty") {
    return (
      <EmptyState
        icon="phone"
        title="No calls yet"
        text="Call someone from a chat. You'll each hear your own language."
        action={
          <Button
            icon="chat"
            onClick={() => {
              go({ screen: "new-chat" });
            }}
          >
            Start a chat
          </Button>
        }
      />
    );
  }
  return <Calls />;
}

/** Calls (SPEC 5): header with new call, the call list, the tab bar. */
export function CallsScreen({ state = "default" }: { state?: CallsState }) {
  const { go } = useNav();
  return (
    <main className={styles.screen}>
      <Header
        title="Calls"
        end={
          <IconButton
            icon="phone-plus"
            label="New call"
            onClick={() => {
              go({ screen: "new-chat" });
            }}
          />
        }
      />
      <div className={styles.scroll}>
        <Body state={state} />
      </div>
      <TabBar
        current="calls"
        onNavigate={(tab) => {
          go({ screen: tab }, { replace: true });
        }}
      />
    </main>
  );
}
