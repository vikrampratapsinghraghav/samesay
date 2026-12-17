import { useState } from "react";
import { useCountdown } from "./use-countdown.ts";
import { plainError, useSendCode, useVerifyCode } from "./use-send-code.ts";

/** A new code can be asked for after this long. */
export const RESEND_AFTER_S = 42;

/** The code step: the typed code, checking it (at once when complete), and asking for a new one. */
export function useCodeSignIn(phone: string) {
  const verify = useVerifyCode();
  const resend = useSendCode();
  const { left, restart } = useCountdown(RESEND_AFTER_S);
  const [code, setCode] = useState("");

  const check = (value: string) => {
    if (value.length === 6 && !verify.isPending) verify.mutate({ phone, code: value });
  };

  return {
    code,
    left,
    checking: verify.isPending,
    wrong: verify.isError,
    error: verify.isError
      ? plainError(verify.error, "That code didn't work. Try again.")
      : resend.isError
        ? plainError(resend.error, "Couldn't send a new code. Try again.")
        : null,
    type: (value: string) => {
      setCode(value);
      verify.reset();
      // A code filled in from Messages is checked at once.
      check(value);
    },
    submit: () => {
      check(code);
    },
    resend: () => {
      restart();
      verify.reset();
      resend.mutate(phone);
    },
  };
}
