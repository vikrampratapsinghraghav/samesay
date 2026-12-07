import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { CallRow, type CallDirection } from "../components/ui/call-row.tsx";
import { ChatList } from "../components/ui/chat-row.tsx";
import { EmptyState } from "../components/ui/empty-state.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { SkeletonList } from "../components/ui/skeleton.tsx";
import { TabBar } from "../components/ui/tab-bar.tsx";
import { useCalls, useStartCall } from "../api/hooks/calls.ts";
import { useServices } from "../api/provider.tsx";
import { useNav } from "../lib/nav.tsx";
import { callRowFrom } from "./view-models.ts";
import styles from "./calls-screen.module.css";

export const CALLS_STATES = ["default", "loading", "empty", "error"] as const;
export type CallsState = (typeof CALLS_STATES)[number];

type MockCall = {
  /** The chat to call back into (live data only). */
  id?: string;
  /** Unique per call; the chat id repeats when you call someone twice. */
  key?: string;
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

function Calls({ calls }: { calls: MockCall[] }) {
  const { go } = useNav();
  const startCall = useStartCall();
  const callBack = (call: MockCall) => {
    const type = call.media === "video" ? "video" : "audio";
    if (!call.id) {
      go({ screen: "call", state: call.media === "video" ? "video" : "voice" });
      return;
    }
    startCall.mutate(
      { conversationId: call.id, type },
      {
        onSuccess: (started) => {
          go({ screen: "call", params: { callId: started.id } });
        },
      },
    );
  };
  return (
    <ChatList label="Recent calls">
      {calls.map((call) => (
        <CallRow
          key={call.key ?? call.name}
          {...call}
          onCallBack={() => {
            callBack(call);
          }}
        />
      ))}
    </ChatList>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.error}>
      <Alert kind="error">Couldn't load your calls. Check your connection and try again.</Alert>
      <Button variant="secondary" icon="retry" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

function Body({ state }: { state: CallsState }) {
  const { go } = useNav();
  if (state === "loading") return <SkeletonList label="Loading calls" />;
  if (state === "error") {
    return (
      <LoadFailed
        onRetry={() => {
          go({ screen: "calls", state: "default" }, { replace: true });
        }}
      />
    );
  }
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
  return <Calls calls={CALLS} />;
}

/** Recent calls from GET /api/calls. */
function LiveBody() {
  const { auth } = useServices();
  const query = useCalls();
  if (query.isPending) return <SkeletonList label="Loading calls" />;
  if (query.isError) {
    return (
      <LoadFailed
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  const calls = query.data.map((item) => callRowFrom(item, auth.userId()));
  if (calls.length === 0) return <Body state="empty" />;
  return <Calls calls={calls} />;
}

/** Calls (SPEC 5): header with new call, the call list, the tab bar. */
export function CallsScreen({ state }: { state?: CallsState }) {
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
      <div className={styles.scroll}>{state ? <Body state={state} /> : <LiveBody />}</div>
      <TabBar
        current="calls"
        onNavigate={(tab) => {
          go({ screen: tab }, { replace: true });
        }}
      />
    </main>
  );
}
