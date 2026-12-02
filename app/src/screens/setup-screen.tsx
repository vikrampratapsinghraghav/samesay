import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { SelectButton } from "../components/ui/select-button.tsx";
import { Icon } from "../design/icon.tsx";
import { useNav } from "../lib/nav.tsx";
import form from "./form-screen.module.css";
import styles from "./setup-screen.module.css";

export const SETUP_STATES = ["recording", "saved", "mic-denied"] as const;
type SetupState = (typeof SETUP_STATES)[number];

const SCRIPT = "“Good morning! I hope you slept well. Tell me about your day…”";

function VoiceStatus({ state }: { state: SetupState }) {
  if (state === "mic-denied") {
    return (
      <Alert kind="error">
        Samesay can't use your microphone. Allow it in Settings, then try again.
      </Alert>
    );
  }
  if (state === "saved") {
    return (
      <p className={styles.saved} role="status">
        <Icon name="check" size={20} />
        Saved. Your family will hear you in your own voice.
      </p>
    );
  }
  return (
    <p className={styles.rec} role="status">
      <span className={styles.dot} aria-hidden="true" />
      <span className="visually-hidden">Recording,</span>
      <span className={styles.time}>0:12</span>
      <span className={styles.wave} aria-hidden="true" />
    </p>
  );
}

function SetupActions({ state }: { state: SetupState }) {
  const { go } = useNav();
  const toState = (next: SetupState) => () => {
    go({ screen: "setup", state: next }, { replace: true });
  };
  const toChats = () => {
    go({ screen: "chats" });
  };
  if (state === "saved") {
    return (
      <Button block onClick={toChats}>
        Continue
      </Button>
    );
  }
  return (
    <>
      {state === "mic-denied" ? (
        <Button block icon="retry" onClick={toState("recording")}>
          Try again
        </Button>
      ) : (
        <Button block icon="pause" onClick={toState("saved")}>
          Stop recording
        </Button>
      )}
      <Button block variant="quiet" onClick={toChats}>
        Skip, use a standard voice
      </Button>
    </>
  );
}

/** Language and voice set-up, step 2 of 2 (SPEC 5). */
export function SetupScreen({ state = "recording" }: { state?: SetupState }) {
  const { back } = useNav();
  return (
    <div className={form.screen}>
      <Header
        title="Set up"
        start={<IconButton icon="back" label="Back" onClick={back} />}
        end={<span>2 of 2</span>}
      />
      <main className={form.body}>
        <Field label="I speak">
          {(control) => <SelectButton {...control} value="English" icon="globe" />}
        </Field>
        <section className={styles.card} aria-labelledby="voice-title">
          <span className={styles.duo}>
            <Icon name="voice" weight="duotone" size={28} />
          </span>
          <h2 id="voice-title" className={styles.title}>
            Your voice
          </h2>
          <p className={styles.text}>
            Read this out loud for 30 seconds. Your family will hear translations in your voice.
          </p>
          <p className={styles.script}>{SCRIPT}</p>
          <VoiceStatus state={state} />
        </section>
        <div className={form.actions}>
          <SetupActions state={state} />
        </div>
      </main>
    </div>
  );
}
