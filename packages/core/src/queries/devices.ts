/** Push: register this phone after sign-in, forget it on sign-out. */
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useServices } from "./provider.tsx";

/**
 * Registers this phone's push tokens for the signed-in account, and again whenever the phone says
 * they may have changed. `signInMark` is anything that changes around sign-in, so it runs again
 * after someone signs in.
 * Never fails loudly: without push the app still works while it's open.
 */
export function usePushRegistration(signInMark?: unknown) {
  const { api, auth, push, deviceId } = useServices();
  const doneFor = useRef<string | null>(null);
  useEffect(() => {
    const register = () => {
      const userId = auth.userId();
      if (!userId) return;
      doneFor.current = userId;
      void push
        .tokens()
        .then((tokens) =>
          Promise.all(tokens.map((t) => api.registerDevice({ ...t, deviceId: deviceId() }))),
        )
        .catch(() => {
          // Try again on the next change or launch.
          doneFor.current = null;
        });
    };
    if (auth.userId() !== doneFor.current) register();
    // A new token, or one the backend dropped, is sent again when the app comes back.
    return push.onChange?.(register);
  }, [api, auth, push, deviceId, signInMark]);
}

/** Forgets this phone's push tokens (best effort), then signs out. */
export function useSignOut() {
  const { api, auth, push } = useServices();
  return useMutation({
    mutationFn: async () => {
      try {
        const tokens = await push.tokens();
        await Promise.allSettled(tokens.map((t) => api.forgetDevice(t.token)));
      } finally {
        await auth.signOut();
      }
    },
  });
}
