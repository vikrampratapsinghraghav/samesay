import { COUNTRIES, countryByCode, parsePhone } from "@samesay/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { numberProblem } from "../model/phone-problem.ts";
import { plainError, useSendCode } from "./use-send-code.ts";

/** The phone step: country, number, what's wrong with it, and sending the code. */
export function usePhoneSignIn() {
  const router = useRouter();
  const send = useSendCode();
  const [country, setCountry] = useState(COUNTRIES[0] ?? countryByCode("UZ"));
  const [phone, setPhone] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);

  const sendCode = () => {
    const parsed = parsePhone(phone, country);
    if (!parsed.ok) {
      setFieldError(numberProblem(parsed.reason));
      return;
    }
    setFieldError(null);
    send.mutate(parsed.e164, {
      onSuccess: () => {
        router.push({ pathname: "/code", params: { phone: parsed.e164 } });
      },
    });
  };

  return {
    country,
    pickCountry: (code: string) => {
      setCountry(countryByCode(code));
    },
    phone,
    setPhone: (value: string) => {
      setPhone(value);
      setFieldError(null);
    },
    fieldError,
    sendCode,
    sending: send.isPending,
    sendError: send.isError ? plainError(send.error, "Couldn't send the code. Try again.") : null,
  };
}
