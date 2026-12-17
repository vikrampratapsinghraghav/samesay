import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button, Icon, Screen, SPACE, Text } from "../../../ui/index.ts";

const POINTS = [
  { icon: "chatbubbles-outline", text: "Chat: they read your words in their language." },
  { icon: "call-outline", text: "Call: they hear you in theirs, as you talk." },
  { icon: "mic-outline", text: "Your voice: translations sound like you." },
] as const;

/** First screen: what Samesay does, and the way in. */
export function WelcomeScreen() {
  const router = useRouter();
  const signIn = () => {
    router.push("/phone");
  };
  return (
    <Screen
      footer={
        <>
          <Button label="Get started" onPress={signIn} />
          <Button label="I have an account" variant="plain" onPress={signIn} />
        </>
      }
    >
      <View style={styles.top}>
        <Text variant="display" accessibilityRole="header">
          Talk in your language. They hear theirs.
        </Text>
        <Text variant="message" tone="ink2">
          Messages and calls, translated as you go, in your own voice.
        </Text>
      </View>
      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.icon} style={styles.point}>
            <Icon name={p.icon} tone="accent" />
            <View style={styles.pointText}>
              <Text variant="secondary">{p.text}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { gap: SPACE.s3, marginTop: SPACE.s8 },
  points: { gap: SPACE.s4, marginTop: SPACE.s6 },
  point: { flexDirection: "row", gap: SPACE.s3, alignItems: "center" },
  pointText: { flex: 1 },
});
