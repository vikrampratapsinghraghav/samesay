import { Stack } from "expo-router";

export default function MainLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="new-chat" options={{ presentation: "modal" }} />
    </Stack>
  );
}
