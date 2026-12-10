import { usePushRegistration, useStayOnline } from "@samesay/core";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { usePorts } from "../platform/index.ts";
import { useUserId } from "./session.tsx";

/**
 * What runs while someone is signed in: this phone's push tokens are registered once per
 * account, a tapped notification opens its chat, and others see you online.
 */
export function SignedInEffects() {
  const userId = useUserId();
  const { notifications } = usePorts();
  const router = useRouter();
  usePushRegistration(userId);
  useStayOnline();
  useEffect(
    () =>
      notifications.onOpen(({ conversationId }) => {
        router.push({ pathname: "/chat/[id]", params: { id: conversationId } });
      }),
    [notifications, router],
  );
  return null;
}
