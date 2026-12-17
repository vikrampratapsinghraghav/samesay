import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SPACE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

/** A small centred label in a list: a day ("Today"), or a call in the chat. */
export function DateChip({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.chip, { backgroundColor: colors.soft }]}>
        <Text variant="meta" tone="ink2">
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: SPACE.s2 },
  chip: { borderRadius: RADIUS.round, paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s1 },
});
