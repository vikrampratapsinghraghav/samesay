import { useState } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { CodeInput } from "../components/ui/code-input.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import styles from "./form-screen.module.css";
import { useNav } from "../lib/nav.tsx";

export const ENTER_CODE_STATES = ["default", "wrong", "expired", "sending"] as const;
type EnterCodeState = (typeof ENTER_CODE_STATES)[number];

const ERRORS: Partial<Record<EnterCodeState, string>> = {
  wrong: "That code didn't work. Check the text and try again.",
  expired: "That code has expired. Send a new one and use it within 10 minutes.",
};

/** Six code boxes, Continue, and a resend timer (SPEC 5). */
export function EnterCodeScreen({ state = "default" }: { state?: EnterCodeState }) {
  const { go, back } = useNav();
  const [code, setCode] = useState(state === "default" ? "481" : "481920");
  const error = ERRORS[state];
  return (
    <div className={styles.screen}>
      <Header start={<IconButton icon="back" label="Back" onClick={back} />} />
      <main className={styles.body}>
        <h1 className={styles.heading}>Enter the code</h1>
        <p className={styles.lead} id="code-sent-to">
          We sent a 6-digit code to <b>+971 50 123 4567</b>.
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
            loading={state === "sending" && "Checking…"}
            onClick={() => {
              go({ screen: "setup" });
            }}
          >
            Continue
          </Button>
          <Button
            block
            variant={state === "expired" ? "secondary" : "quiet"}
            onClick={() => {
              go({ screen: "enter-code" }, { replace: true });
            }}
            disabled={state !== "expired"}
          >
            {state === "expired" ? "Send a new code" : "Send a new code in 0:42"}
          </Button>
        </div>
      </main>
    </div>
  );
}
