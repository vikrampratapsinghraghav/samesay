import { useState } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { PhoneInput } from "../components/ui/phone-input.tsx";
import styles from "./form-screen.module.css";
import { useNav } from "../lib/nav.tsx";

export const SIGN_IN_STATES = ["default", "sending", "invalid", "offline"] as const;
type SignInState = (typeof SIGN_IN_STATES)[number];

const NUMBER = "50 123 4567";

/** Phone number, Send code, or continue as a guest (SPEC 5). */
export function SignInScreen({ state = "default" }: { state?: SignInState }) {
  const { go, back } = useNav();
  const [phone, setPhone] = useState(state === "invalid" ? "50 12" : NUMBER);
  return (
    <div className={styles.screen}>
      <Header start={<IconButton icon="back" label="Back" onClick={back} />} />
      <main className={styles.body}>
        <h1 className={styles.heading}>Your phone number</h1>
        <p className={styles.lead}>We'll text you a 6-digit code to check it's you.</p>
        <Field
          label="Phone number"
          hint="Only you and the people you talk to can read your chats."
          error={
            state === "invalid" ? "That number looks too short. Check it and try again." : undefined
          }
        >
          {(control) => (
            <PhoneInput {...control} country="AE +971" value={phone} onChange={setPhone} />
          )}
        </Field>
        {state === "offline" && (
          <Alert kind="error">
            No internet. Connect to Wi-Fi or mobile data, then send the code.
          </Alert>
        )}
        <div className={styles.actions}>
          <Button
            block
            loading={state === "sending" && "Sending…"}
            onClick={() => {
              go({ screen: "enter-code" });
            }}
          >
            Send code
          </Button>
          <Button
            block
            variant="quiet"
            onClick={() => {
              go({ screen: "chats" });
            }}
          >
            Continue as a guest
          </Button>
        </div>
      </main>
    </div>
  );
}
