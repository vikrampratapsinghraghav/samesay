import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SPACE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

/** An unread count on the accent colour; "99+" past 99. */
export function Badge({ count }: { count: number }) {
  const { colors } = useTheme();
  const label = count > 99 ? "99+" : String(count);
  return (
    <View
      accessibilityLabel={`${String(count)} unread`}
      style={[styles.badge, { backgroundColor: colors.accent }]}
    >
      <Text variant="meta" tone="onAccent">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minWidth: SPACE.s6,
    paddingHorizontal: SPACE.s2,
    paddingVertical: SPACE.s1 / 2,
    borderRadius: RADIUS.round,
    alignItems: "center",
  },
});
