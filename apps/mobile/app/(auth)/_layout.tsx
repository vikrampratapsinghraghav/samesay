import { Stack } from "expo-router";

/** Sign-in: native back buttons, no titles; the welcome screen has no bar at all. */
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ title: "", headerBackTitle: "Back", headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
