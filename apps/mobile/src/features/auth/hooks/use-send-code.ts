import { isApiError, useServices } from "@samesay/core";
import { useMutation } from "@tanstack/react-query";

/** Auth errors are already plain words; anything else stays generic. */
export const plainError = (reason: unknown, fallback: string): string =>
  isApiError(reason) ? reason.message : fallback;

/** Texts a 6-digit code to the number (Supabase Auth). */
export function useSendCode() {
  const { auth } = useServices();
  return useMutation({ mutationFn: (e164: string) => auth.sendCode(e164) });
}

/** Checks the code; once it's right the session gate moves you on by itself. */
export function useVerifyCode() {
  const { auth } = useServices();
  return useMutation({
    mutationFn: ({ phone, code }: { phone: string; code: string }) => auth.verifyCode(phone, code),
  });
}
