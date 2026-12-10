import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState, type ReactNode } from "react";
import { env } from "../config/env.ts";
import { createNativePorts } from "../platform/index.ts";
import { AppProviders } from "./providers.tsx";
import { createAppServices } from "./services.ts";
import { useGate } from "./session.tsx";

/** Services and native ports, built once for the life of the app. */
export function AppRoot({ children }: { children: ReactNode }) {
  const [services] = useState(() => createAppServices(env));
  const [ports] = useState(createNativePorts);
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
  );
}
