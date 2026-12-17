import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, SPACE, type Palette } from "../theme/tokens.ts";
import { Icon, type IconName } from "./icon.tsx";
import { Text } from "./text.tsx";

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "plain";
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner and ignores presses (the action is running). */
  busy?: boolean;
  accessibilityHint?: string;
};

const TONES = {
  primary: "onAccent",
  secondary: "ink",
  danger: "errorText",
  plain: "accent",
} as const;

/** Background and text colour for each kind of button. */
function coloursFor(variant: NonNullable<ButtonProps["variant"]>, colors: Palette) {
  const fill = {
    primary: colors.accent,
    secondary: colors.soft,
    danger: colors.errorWash,
    plain: "transparent",
  }[variant];
  return { fill, tone: TONES[variant] };
}

/** The one button: full-width, 54 pt tall, primary in the accent colour. */
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
  busy = false,
  accessibilityHint,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || busy;
  const { fill, tone } = coloursFor(variant, colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: pressed && variant === "primary" ? colors.accentPress : fill,
        },
        inactive && styles.inactive,
      ]}
    >
      <View style={styles.row}>
        {busy ? (
          <ActivityIndicator color={colors[tone]} />
        ) : (
          <>
            {icon ? <Icon name={icon} tone={tone} /> : null}
            <Text variant="name" tone={tone}>
              {label}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: SIZE.button,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.s5,
    justifyContent: "center",
    alignItems: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: SPACE.s2 },
  inactive: { opacity: 0.5 },
});
