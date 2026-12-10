import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Screen, SPACE, Text, TopBar } from "../../../ui/index.ts";

const SECTIONS: readonly { title: string; body: string }[] = [
  {
    title: "What we keep",
    body: "Your phone number (to sign in), your name, username and language, your chats and the list of your calls.",
  },
  {
    title: "Your voice",
    body: "Only if you record it. We use it to read your words to the other person in your own voice. Delete it any time in Language and voice.",
  },
  {
    title: "Calls",
    body: "Calls aren't recorded. While you talk, your speech goes to our translation services to be written down, translated and spoken. We don't keep it.",
  },
  {
    title: "Who sees what",
    body: "People find you by name, by username, or by a number they already know. Your number isn't shown to anyone. Blocked people can't message or call you.",
  },
  {
    title: "Leaving",
    body: "Delete account in Settings removes your profile, chats, calls and voice for good.",
  },
];

/** Settings → Privacy: what the app keeps and why, in plain words. */
export function PrivacyScreen() {
  const router = useRouter();
  return (
    <Screen scroll>
      <TopBar
        title="Privacy and your data"
        onBack={() => {
          router.back();
        }}
      />
      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text variant="name" accessibilityRole="header">
            {section.title}
          </Text>
          <Text variant="secondary" tone="ink2">
            {section.body}
          </Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACE.s1 },
});
