import { AnswerButtons } from "../components/ui/call-controls.tsx";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { Icon } from "../design/icon.tsx";
import { useEffect } from "react";
import { useCall, useCallAction } from "../api/hooks/calls.ts";
import { useConversations } from "../api/hooks/chats.ts";
import { useMe } from "../api/hooks/me.ts";
import { languageName } from "../lib/languages.ts";
import { useNav } from "../lib/nav.tsx";
import { Alert } from "../components/ui/alert.tsx";
import styles from "./incoming-call-screen.module.css";

export const INCOMING_CALL_STATES = ["video", "voice", "missed"] as const;
export type IncomingCallState = (typeof INCOMING_CALL_STATES)[number];

const CALLER = { name: "Mexriniso", language: "Oʻzbekcha" };
const MY_LANGUAGE = "English";
const MISSED_AT = "09:41";

type Caller = { name: string; language: string; myLanguage: string };
const MOCK_CALLER: Caller = { ...CALLER, myLanguage: MY_LANGUAGE };

function Ringing({
  kind,
  caller = MOCK_CALLER,
  onAccept,
  onDecline,
  answering = false,
}: {
  kind: "video" | "voice";
  caller?: Caller;
  onAccept?: () => void;
  onDecline?: () => void;
  answering?: boolean;
}) {
  const { go, back } = useNav();
  const callType = kind === "video" ? "Video call" : "Voice call";
  return (
    <>
      <div className={styles.top}>
        <Avatar name={caller.name} size="xl" />
        <h1 className={styles.name}>{caller.name}</h1>
        <p className={styles.sub}>
          {callType} · speaks {caller.language}
        </p>
        <p className={styles.pill}>
          <Icon name="translate" size={20} />
          You'll hear {caller.myLanguage}
        </p>
      </div>
      <AnswerButtons
        kind={kind}
        answering={answering}
        onDecline={onDecline ?? back}
        onAccept={
          onAccept ??
          (() => {
            go({ screen: "call", state: kind }, { replace: true });
          })
        }
      />
    </>
  );
}

/** After a missed call the ringing screen is replaced by what the call row says (SPEC 5). */
function Missed() {
  const { go, back } = useNav();
  return (
    <div className={styles.missed}>
      <Avatar name={CALLER.name} size="xl" />
      <Icon name="missed" size={28} />
      <h1 className={styles.name}>Missed call from {CALLER.name}</h1>
      <p className={styles.sub}>Video call · {MISSED_AT}</p>
      <Button
        icon="video"
        className={styles.callBack}
        onClick={() => {
          go({ screen: "call", state: "video" }, { replace: true });
        }}
      >
        Call back
      </Button>
      <Button variant="secondary" onClick={back}>
        Close
      </Button>
    </div>
  );
}

/** Incoming call (SPEC 4.19): who is calling, the language you'll hear, Decline / Accept. */
/** A real incoming call: answer opens the call, decline goes back; ends itself if they hang up. */
function LiveIncoming({ callId }: { callId: string }) {
  const { go, back } = useNav();
  const call = useCall(callId);
  const action = useCallAction(callId);
  const chats = useConversations();
  const me = useMe();
  const c = call.data;
  const other = chats.data?.find((chat) => chat.id === c?.conversationId)?.other;
  const ended = c !== undefined && c.state !== "ringing";
  useEffect(() => {
    // Answered on another phone, cancelled or missed: stop showing the ring.
    if (ended && c.state !== "accepted") back();
  }, [back, c, ended]);
  if (!c) return <main className={styles.screen} />;
  const caller: Caller = {
    name: other?.name ?? "",
    language: languageName(other?.lang),
    myLanguage: languageName(me.data?.lang ?? "en"),
  };
  return (
    <main className={styles.screen}>
      {action.isError && (
        <Alert kind="error" className={styles.alert}>
          {action.error.message}
        </Alert>
      )}
      <Ringing
        kind={c.type === "video" ? "video" : "voice"}
        caller={caller}
        answering={action.isPending && action.variables === "answer"}
        onDecline={() => {
          // The declined call comes back and the effect above leaves the screen.
          action.mutate("decline");
        }}
        onAccept={() => {
          action.mutate("answer", {
            onSuccess: () => {
              go({ screen: "call", params: { callId } }, { replace: true });
            },
          });
        }}
      />
    </main>
  );
}

export function IncomingCallScreen({ state }: { state?: IncomingCallState }) {
  const callId = useNav().route.params?.callId;
  if (!state && callId) return <LiveIncoming callId={callId} />;
  state ??= "video";
  return (
    <main className={styles.screen}>
      {state === "missed" ? <Missed /> : <Ringing kind={state} />}
    </main>
  );
}
