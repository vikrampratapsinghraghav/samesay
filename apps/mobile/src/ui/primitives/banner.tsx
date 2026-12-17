import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SPACE } from "../theme/tokens.ts";
import { Button } from "./button.tsx";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

/** A strip that says something is wrong or degraded (offline, an error), with an optional fix. */
export function Banner({
  message,
  kind = "warn",
  action,
}: {
  message: string;
  kind?: "warn" | "error";
  action?: { label: string; onPress: () => void } | undefined;
}) {
  const { colors } = useTheme();
  const tone = kind === "warn" ? "warnText" : "errorText";
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.wrap,
        {
          backgroundColor: kind === "warn" ? colors.warnWash : colors.errorWash,
        },
      ]}
    >
      <View style={styles.row}>
        <Icon name={kind === "warn" ? "cloud-offline-outline" : "warning-outline"} tone={tone} />
        <View style={styles.text}>
          <Text variant="secondary" tone={tone}>
            {message}
          </Text>
        </View>
      </View>
      {action ? <Button label={action.label} onPress={action.onPress} variant="plain" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: RADIUS.control, padding: SPACE.s3, gap: SPACE.s2 },
  row: { flexDirection: "row", gap: SPACE.s2, alignItems: "center" },
  text: { flex: 1 },
});
