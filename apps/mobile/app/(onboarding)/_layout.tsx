import { Stack } from "expo-router";

/** Profile then setup; no going back to sign-in once you're in. */
export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ title: "", headerBackTitle: "Back", headerShadowVisible: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
