import { Tabs } from "expo-router";
import { Icon, type IconName, useTheme } from "../../../src/ui/index.ts";

const icon = (name: IconName) =>
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={name} tone={focused ? "accent" : "ink3"} />;
  };

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.accent }}>
      <Tabs.Screen name="index" options={{ title: "Chats", tabBarIcon: icon("chatbubbles") }} />
      <Tabs.Screen name="calls" options={{ title: "Calls", tabBarIcon: icon("call") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: icon("settings") }} />
    </Tabs>
  );
}
