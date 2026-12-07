/** Push: register this phone after sign-in, forget it on sign-out. */
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { deviceId } from "../../lib/device-id.ts";
import { useServices } from "../provider.tsx";

/**
 * Registers this phone's push tokens once per signed-in account. `signInMark` is anything that
 * changes around sign-in (the current screen), so it runs again after someone signs in.
 * Never fails loudly: without push the app still works while it's open.
 */
export function usePushRegistration(signInMark?: unknown) {
  const { api, auth, push } = useServices();
  const doneFor = useRef<string | null>(null);
  useEffect(() => {
    const userId = auth.userId();
    if (!userId || doneFor.current === userId) return;
    doneFor.current = userId;
    void push
      .tokens()
      .then((tokens) =>
        Promise.all(tokens.map((t) => api.registerDevice({ ...t, deviceId: deviceId() }))),
      )
      .catch(() => {
        // Try again next launch.
        doneFor.current = null;
      });
  }, [api, auth, push, signInMark]);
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
