import { useEffect, useState } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { CodeInput } from "../components/ui/code-input.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import styles from "./form-screen.module.css";
import { useServices } from "../api/provider.tsx";
import { useNav } from "../lib/nav.tsx";
import { isApiError } from "../api/errors.ts";

export const ENTER_CODE_STATES = ["default", "wrong", "expired", "sending"] as const;
type EnterCodeState = (typeof ENTER_CODE_STATES)[number];

const ERRORS: Partial<Record<EnterCodeState, string>> = {
  wrong: "That code didn't work. Check the text and try again.",
  expired: "That code has expired. Send a new one and use it within 10 minutes.",
};

/** Six code boxes, Continue, and a resend timer (SPEC 5). */
const RESEND_AFTER_S = 42;

/** Seconds left before a new code may be sent, counting down from `start`. */
function useCountdown(start: number, running: boolean) {
  const [left, setLeft] = useState(start);
  useEffect(() => {
    if (!running || left <= 0) return;
    const timer = setTimeout(() => {
      setLeft((s) => s - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [left, running]);
  return [left, setLeft] as const;
}

/** "+971501234567" → "+971 50 123 4567" for showing. */
const spaced = (e164: string) => e164.replace(/^(\+\d{3})(\d{2})(\d{3})(\d+)$/, "$1 $2 $3 $4");

export function EnterCodeScreen({ state }: { state?: EnterCodeState }) {
  const { go, back, route } = useNav();
  const { auth } = useServices();
  const live = !state;
  const phone = route.params?.phone ?? "+971501234567";
  const [code, setCode] = useState(
    state === undefined ? "" : state === "default" ? "481" : "481920",
  );
  const [checking, setChecking] = useState(false);
  const [liveError, setLiveError] = useState<string | undefined>(undefined);
  const [left, setLeft] = useCountdown(live ? RESEND_AFTER_S : 0, live);
  const error = state ? ERRORS[state] : liveError;

  const verify = () => {
    if (!live) {
      go({ screen: "profile" });
      return;
    }
    setChecking(true);
    setLiveError(undefined);
    auth.verifyCode(phone, code).then(
      () => {
        setChecking(false);
        go({ screen: "profile" }, { replace: true });
      },
      (reason: unknown) => {
        setChecking(false);
        setLiveError(isApiError(reason) ? reason.message : "That code didn't work. Try again.");
      },
    );
  };

  const resend = () => {
    if (!live) {
      go({ screen: "enter-code" }, { replace: true });
      return;
    }
    setLeft(RESEND_AFTER_S);
    auth.sendCode(phone).catch((reason: unknown) => {
      setLiveError(isApiError(reason) ? reason.message : "Couldn't send a new code. Try again.");
    });
  };
  const canResend = live ? left <= 0 : state === "expired";
  const resendLabel = live
    ? left > 0
      ? `Send a new code in 0:${String(left).padStart(2, "0")}`
      : "Send a new code"
    : state === "expired"
      ? "Send a new code"
      : "Send a new code in 0:42";
  return (
    <div className={styles.screen}>
      <Header start={<IconButton icon="back" label="Back" onClick={back} />} />
      <main className={styles.body}>
        <h1 className={styles.heading}>Enter the code</h1>
        <p className={styles.lead} id="code-sent-to">
          We sent a 6-digit code to <b>{spaced(phone)}</b>.
        </p>
        <CodeInput
          value={code}
          onChange={setCode}
          invalid={error !== undefined}
          describedBy={error ? "code-error" : "code-sent-to"}
        />
        {error && (
          <div id="code-error">
            <Alert kind="error">{error}</Alert>
          </div>
        )}
        <div className={styles.actions}>
          <Button
            block
            disabled={code.length < 6 || state === "wrong"}
            loading={(state === "sending" || checking) && "Checking…"}
            onClick={verify}
          >
            Continue
          </Button>
          <Button
            block
            variant={canResend ? "secondary" : "quiet"}
            onClick={resend}
            disabled={!canResend}
          >
            {resendLabel}
          </Button>
        </div>
      </main>
    </div>
  );
}
