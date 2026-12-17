import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState, type ReactNode } from "react";
import { env } from "../config/env.ts";
import { createNativePorts, pushTokensFrom } from "../platform/index.ts";
import { AppProviders } from "./providers.tsx";
import { createAppServices } from "./services.ts";
import { SignedInEffects } from "./signed-in-effects.tsx";
import { useGate } from "./session.tsx";

/** Services and native ports, built once for the life of the app. */
export function AppRoot({ children }: { children: ReactNode }) {
  const [ports] = useState(() => createNativePorts({ mock: env.mode === "mock" }));
  const [services] = useState(() =>
    createAppServices(env, {
      push: pushTokensFrom([ports.notifications.token, ports.calls.callKit.voipToken]),
    }),
  );
  return (
    <AppProviders services={services} ports={ports}>
      {children}
    </AppProviders>
  );
}

/**
 * Only the screens you're allowed to see exist: signed out → sign-in, new account → onboarding,
 * otherwise the app. The splash stays up until the saved session is read.
 */
export function RootNavigator() {
  const gate = useGate();
  useEffect(() => {
    if (gate !== "loading") void SplashScreen.hideAsync();
  }, [gate]);
  if (gate === "loading") return null;
  return (
    <>
      {gate === "ready" ? <SignedInEffects /> : null}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={gate === "signed-out"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={gate === "onboarding"}>
          <Stack.Screen name="(onboarding)" />
        </Stack.Protected>
        <Stack.Protected guard={gate === "ready"}>
          <Stack.Screen name="(main)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
