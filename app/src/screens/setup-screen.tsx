import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { SelectButton } from "../components/ui/select-button.tsx";
import { Icon } from "../design/icon.tsx";
import { useState } from "react";
import { useFeatures, useMe, useUpdateMe } from "../api/hooks/me.ts";
import { VoiceRecorder } from "./voice-recorder.tsx";
import {
  appLanguageSchema as languageSchema,
  type AppLanguage as Language,
} from "@samesay/contracts";
import { Sheet } from "../components/ui/sheet.tsx";
import { LANGUAGES, languageName } from "../lib/languages.ts";
import { useNav } from "../lib/nav.tsx";
import form from "./form-screen.module.css";
import styles from "./setup-screen.module.css";

export const SETUP_STATES = ["recording", "saved", "mic-denied"] as const;
type SetupState = (typeof SETUP_STATES)[number];

/** Text to read aloud, in the language you speak, so the voice is recorded in it. */
const SCRIPTS: Record<string, string> = {
  en: "“Good morning! I hope you slept well. Tell me about your day…”",
  uz: "“Xayrli tong! Yaxshi uxladingiz degan umiddaman. Kuningiz haqida aytib bering…”",
  ru: "«Доброе утро! Надеюсь, вы хорошо выспались. Расскажите, как прошёл ваш день…»",
};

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

function SetupActions({
  state,
  onStep,
  onDone,
  saving,
}: {
  state: SetupState;
  onStep: (next: SetupState) => void;
  onDone: () => void;
  saving: boolean;
}) {
  if (state === "saved") {
    return (
      <Button block onClick={onDone} loading={saving && "Saving…"}>
        Continue
      </Button>
    );
  }
  return (
    <>
      {state === "mic-denied" ? (
        <Button
          block
          icon="retry"
          onClick={() => {
            onStep("recording");
          }}
        >
          Try again
        </Button>
      ) : (
        <Button
          block
          icon="pause"
          onClick={() => {
            onStep("saved");
          }}
        >
          Stop recording
        </Button>
      )}
      <Button block variant="quiet" onClick={onDone} loading={saving && "Saving…"}>
        Skip, use a standard voice
      </Button>
    </>
  );
}

/**
 * Language and voice set-up, step 2 of 2 (SPEC 5). Saves the language with PATCH /api/me and
 * records the voice (POST /api/me/voice). Guests and a switched-off voice cloning skip the voice.
 */
export function SetupScreen({ state }: { state?: SetupState }) {
  const { go, back } = useNav();
  const me = useMe();
  const save = useUpdateMe();
  const features = useFeatures();
  const [step, setStep] = useState<SetupState>("recording");
  const [picked, setPicked] = useState<Language | null>(null);
  const [picking, setPicking] = useState(false);
  const live = !state;
  const shown = state ?? step;
  const lang = picked ?? languageSchema.catch("en").parse(me.data?.lang);
  const showVoice = !live || (me.data?.isGuest !== true && features.data?.voiceCloning !== false);

  const onStep = (next: SetupState) => {
    if (live) setStep(next);
    else go({ screen: "setup", state: next }, { replace: true });
  };
  const onDone = () => {
    if (!live) {
      go({ screen: "chats" });
      return;
    }
    save.mutate(
      { lang },
      {
        onSuccess: () => {
          go({ screen: "chats" }, { replace: true });
        },
      },
    );
  };

  return (
    <div className={form.screen}>
      <Header
        title="Set up"
        start={<IconButton icon="back" label="Back" onClick={back} />}
        end={<span>2 of 2</span>}
      />
      <main className={form.body}>
        <Field label="I speak">
          {(control) => (
            <SelectButton
              {...control}
              value={languageName(lang)}
              icon="globe"
              onPick={() => {
                setPicking(true);
              }}
            />
          )}
        </Field>
        {showVoice && (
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
            <p className={styles.script}>{SCRIPTS[lang] ?? SCRIPTS.en}</p>
            {live ? <VoiceRecorder /> : <VoiceStatus state={shown} />}
          </section>
        )}
        {save.isError && <Alert kind="error">{save.error.message}</Alert>}
        <div className={form.actions}>
          {live ? (
            <Button block onClick={onDone} loading={save.isPending && "Saving…"}>
              Continue
            </Button>
          ) : (
            <SetupActions state={shown} onStep={onStep} onDone={onDone} saving={save.isPending} />
          )}
        </div>
      </main>
      {picking && (
        <Sheet
          title="I speak"
          onClose={() => {
            setPicking(false);
          }}
        >
          {LANGUAGES.map(({ code, name }) => (
            <Button
              key={code}
              block
              variant={code === lang ? "secondary" : "quiet"}
              onClick={() => {
                setPicked(languageSchema.catch("en").parse(code));
                setPicking(false);
              }}
            >
              {name}
            </Button>
          ))}
        </Sheet>
      )}
    </div>
  );
}
