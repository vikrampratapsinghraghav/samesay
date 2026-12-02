import { AnswerButtons } from "../components/ui/call-controls.tsx";
import { Avatar } from "../components/ui/avatar.tsx";
import { Button } from "../components/ui/button.tsx";
import { Icon } from "../design/icon.tsx";
import { useNav } from "../lib/nav.tsx";
import styles from "./incoming-call-screen.module.css";

export const INCOMING_CALL_STATES = ["video", "voice", "missed"] as const;
export type IncomingCallState = (typeof INCOMING_CALL_STATES)[number];

const CALLER = { name: "Mexriniso", language: "Oʻzbekcha" };
const MY_LANGUAGE = "English";
const MISSED_AT = "09:41";

function Ringing({ kind }: { kind: "video" | "voice" }) {
  const { go, back } = useNav();
  const callType = kind === "video" ? "Video call" : "Voice call";
  return (
    <>
      <div className={styles.top}>
        <Avatar name={CALLER.name} size="xl" />
        <h1 className={styles.name}>{CALLER.name}</h1>
        <p className={styles.sub}>
          {callType} · speaks {CALLER.language}
        </p>
        <p className={styles.pill}>
          <Icon name="translate" size={20} />
          You'll hear {MY_LANGUAGE}
        </p>
      </div>
      <AnswerButtons
        kind={kind}
        onDecline={back}
        onAccept={() => {
          go({ screen: "call", state: kind }, { replace: true });
        }}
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
export function IncomingCallScreen({ state = "video" }: { state?: IncomingCallState }) {
  return (
    <main className={styles.screen}>
      {state === "missed" ? <Missed /> : <Ringing kind={state} />}
    </main>
  );
}
