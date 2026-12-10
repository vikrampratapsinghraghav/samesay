import { StyleSheet, Switch, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { SIZE, SPACE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

/** A setting that is on or off. */
export function SwitchRow({
  label,
  hint,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text variant="name">{label}</Text>
        {hint ? (
          <Text variant="secondary" tone="ink2">
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.accent, false: colors.switchOff }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: SIZE.tap + SPACE.s4,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.s3,
    paddingHorizontal: SPACE.s5,
  },
  text: { flex: 1, gap: SPACE.s1 },
});
