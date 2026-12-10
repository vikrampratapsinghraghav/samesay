import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Banner, Button, Screen, Text } from "../../../ui/index.ts";
import { CodeField } from "../components/code-field.tsx";
import { useCodeSignIn } from "../hooks/use-code-sign-in.ts";
import { spacedPhone } from "../model/phone-problem.ts";

const E164 = /^\+\d{8,15}$/;

/** The 6-digit code. A good code signs you in and the session gate moves you on. */
export function CodeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone = typeof params.phone === "string" && E164.test(params.phone) ? params.phone : null;
  // A link without a usable number: start again from the phone step.
  useEffect(() => {
    if (!phone) router.replace("/phone");
  }, [phone, router]);
  return phone ? <CodeForm phone={phone} /> : null;
}

function CodeForm({ phone }: { phone: string }) {
  const flow = useCodeSignIn(phone);
  const waiting = flow.left > 0;
  return (
    <Screen
      scroll
      footer={
        <>
          <Button
            label="Continue"
            disabled={flow.code.length < 6}
            busy={flow.checking}
            onPress={flow.submit}
          />
          <Button
            label={
              waiting
                ? `Send a new code in 0:${String(flow.left).padStart(2, "0")}`
                : "Send a new code"
            }
            variant={waiting ? "plain" : "secondary"}
            disabled={waiting}
            onPress={flow.resend}
          />
        </>
      }
    >
      <Text variant="display" accessibilityRole="header">
        Enter the code
      </Text>
      <Text variant="message" tone="ink2">
        We sent a 6-digit code to {spacedPhone(phone)}.
      </Text>
      <CodeField value={flow.code} invalid={flow.wrong} onChange={flow.type} />
      {flow.error ? <Banner kind="error" message={flow.error} /> : null}
    </Screen>
  );
}
