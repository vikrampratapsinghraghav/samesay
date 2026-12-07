import { useState, type SyntheticEvent } from "react";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Field } from "../components/ui/field.tsx";
import { Header } from "../components/ui/header.tsx";
import { IconButton } from "../components/ui/icon-button.tsx";
import { PhoneInput } from "../components/ui/phone-input.tsx";
import styles from "./form-screen.module.css";
import { isApiError } from "../api/errors.ts";
import { useServices } from "../api/provider.tsx";
import { useNav } from "../lib/nav.tsx";
import { COUNTRIES, countryByCode, parsePhone, type ParsedPhone } from "../lib/phone.ts";

export const SIGN_IN_STATES = ["default", "sending", "invalid", "offline"] as const;
type SignInState = (typeof SIGN_IN_STATES)[number];

/** What to say about a number that can't be used, under the field. */
const NUMBER_PROBLEM: Record<Exclude<ParsedPhone, { ok: true }>["reason"], string> = {
  empty: "Enter your phone number.",
  letters: "Use numbers only, like the example in the box.",
  short: "That number looks too short. Check it and try again.",
  long: "That number looks too long. Check it and try again.",
};

/** Only one problem shows at a time: under the field (the number) or in a banner (sending). */
type Problem = { where: "field" | "banner"; text: string } | null;

const GALLERY_PROBLEM: Partial<Record<SignInState, Problem>> = {
  invalid: { where: "field", text: NUMBER_PROBLEM.short },
  offline: {
    where: "banner",
    text: "No internet. Connect to Wi-Fi or mobile data, then send the code.",
  },
};

/** Phone number and Send code (SPEC 5). Phone sign-in only: guest sign-in is off for now. */
export function SignInScreen({ state }: { state?: SignInState }) {
  const { go, back } = useNav();
  const { auth } = useServices();
  const [country, setCountry] = useState(COUNTRIES[0] ?? countryByCode("UZ"));
  const [phone, setPhone] = useState(state === "invalid" ? "90 1" : "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>((state && GALLERY_PROBLEM[state]) ?? null);
  const live = !state;

  const sendCode = (event?: SyntheticEvent) => {
    event?.preventDefault();
    if (!live) {
      go({ screen: "enter-code" });
      return;
    }
    const parsed = parsePhone(phone, country);
    if (!parsed.ok) {
      setProblem({ where: "field", text: NUMBER_PROBLEM[parsed.reason] });
      return;
    }
    setProblem(null);
    setBusy(true);
    auth.sendCode(parsed.e164).then(
      () => {
        setBusy(false);
        go({ screen: "enter-code", params: { phone: parsed.e164 } });
      },
      (reason: unknown) => {
        setBusy(false);
        // Auth errors are already plain words; anything else stays generic.
        setProblem({
          where: "banner",
          text: isApiError(reason) ? reason.message : "Couldn't send the code. Try again.",
        });
      },
    );
  };

  return (
    <div className={styles.screen}>
      <Header start={<IconButton icon="back" label="Back" onClick={back} />} />
      <form className={styles.body} onSubmit={sendCode} noValidate>
        <h1 className={styles.heading}>Your phone number</h1>
        <p className={styles.lead}>We'll text you a 6-digit code to check it's you.</p>
        <Field
          label="Phone number"
          hint="Only you and the people you talk to can read your chats."
          error={problem?.where === "field" ? problem.text : undefined}
        >
          {(control) => (
            <PhoneInput
              {...control}
              country={country}
              onCountryChange={(code) => {
                setCountry(countryByCode(code));
              }}
              value={phone}
              onChange={(value) => {
                setPhone(value);
                if (problem?.where === "field") setProblem(null);
              }}
            />
          )}
        </Field>
        {problem?.where === "banner" && <Alert kind="error">{problem.text}</Alert>}
        <div className={styles.actions}>
          <Button block type="submit" loading={(state === "sending" || busy) && "Sending…"}>
            Send code
          </Button>
        </div>
      </form>
    </div>
  );
}
