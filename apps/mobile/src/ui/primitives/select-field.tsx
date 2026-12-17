import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, SPACE } from "../theme/tokens.ts";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

/** A labelled field that opens a picker (country, language): looks like an input, acts as a button. */
export function SelectField({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="meta" tone="ink2">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint="Opens a list to choose from"
        onPress={onPress}
        style={[styles.field, { backgroundColor: colors.soft }]}
      >
        <View style={styles.value}>
          <Text variant="message" numberOfLines={1}>
            {value}
          </Text>
        </View>
        <Icon name="chevron-down" tone="ink3" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.s2 },
  field: {
    minHeight: SIZE.input,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.s4,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.s2,
  },
  value: { flex: 1 },
});
