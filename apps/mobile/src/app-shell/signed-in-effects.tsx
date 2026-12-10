import { usePushRegistration, useStayOnline } from "@samesay/core";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { usePorts } from "../platform/index.ts";
import { useUserId } from "./session.tsx";
import { useCallBridge } from "./use-call-bridge.ts";

/**
 * What runs while someone is signed in: this phone's push tokens are registered once per
 * account, a tapped notification opens its chat, others see you online, and calls ring.
 */
export function SignedInEffects() {
  const userId = useUserId();
  const { notifications } = usePorts();
  const router = useRouter();
  usePushRegistration(userId);
  useStayOnline();
  useCallBridge();
  useEffect(
    () =>
      notifications.onOpen(({ conversationId }) => {
        router.push({ pathname: "/chat/[id]", params: { id: conversationId } });
      }),
    [notifications, router],
  );
  return null;
}
