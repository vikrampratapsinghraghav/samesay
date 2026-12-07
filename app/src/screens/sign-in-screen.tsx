import { useState } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { PhoneInput } from "../components/ui/phone-input.tsx";
import styles from "./form-screen.module.css";
import { useServices } from "../api/provider.tsx";
import { useNav } from "../lib/nav.tsx";

export const SIGN_IN_STATES = ["default", "sending", "invalid", "offline"] as const;
type SignInState = (typeof SIGN_IN_STATES)[number];

const NUMBER = "50 123 4567";

const COUNTRY_CODE = "+971";
const MIN_DIGITS = 7;

/** "+971501234567" from what was typed, or null when it's too short to be a number. */
export function toE164(typed: string): string | null {
  const digits = typed.replace(/\D/g, "");
  return digits.length >= MIN_DIGITS ? `${COUNTRY_CODE}${digits}` : null;
}

/** Phone number and Send code (SPEC 5). Phone sign-in only: guest sign-in is off for now. */
export function SignInScreen({ state }: { state?: SignInState }) {
  const { go, back } = useNav();
  const { auth } = useServices();
  const [phone, setPhone] = useState(state === "invalid" ? "50 12" : NUMBER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(
    state === "invalid" ? "That number looks too short. Check it and try again." : undefined,
  );
  const [failure, setFailure] = useState<string | null>(
    state === "offline"
      ? "No internet. Connect to Wi-Fi or mobile data, then send the code."
      : null,
  );
  const live = !state;

  const sendCode = () => {
    if (!live) {
      go({ screen: "enter-code" });
      return;
    }
    const e164 = toE164(phone);
    if (!e164) {
      setError("That number looks too short. Check it and try again.");
      return;
    }
    setError(undefined);
    setFailure(null);
    setBusy(true);
    auth.sendCode(e164).then(
      () => {
        setBusy(false);
        go({ screen: "enter-code", params: { phone: e164 } });
      },
      (reason: unknown) => {
        setBusy(false);
        setFailure(reason instanceof Error ? reason.message : "Couldn't send the code. Try again.");
      },
    );
  };

  return (
    <div className={styles.screen}>
      <Header start={<IconButton icon="back" label="Back" onClick={back} />} />
      <main className={styles.body}>
        <h1 className={styles.heading}>Your phone number</h1>
        <p className={styles.lead}>We'll text you a 6-digit code to check it's you.</p>
        <Field
          label="Phone number"
          hint="Only you and the people you talk to can read your chats."
          error={error}
        >
          {(control) => (
            <PhoneInput {...control} country="AE +971" value={phone} onChange={setPhone} />
          )}
        </Field>
        {failure && <Alert kind="error">{failure}</Alert>}
        <div className={styles.actions}>
          <Button block loading={(state === "sending" || busy) && "Sending…"} onClick={sendCode}>
            Send code
          </Button>
        </div>
      </main>
    </div>
  );
}
