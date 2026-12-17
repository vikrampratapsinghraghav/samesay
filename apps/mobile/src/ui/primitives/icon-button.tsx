import { Pressable, StyleSheet } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, type Palette } from "../theme/tokens.ts";
import { Icon, type IconName } from "./icon.tsx";

/** A round 44-pt icon button (header actions, call controls). `label` is what VoiceOver reads. */
export function IconButton({
  icon,
  label,
  onPress,
  tone = "ink",
  fill = "soft",
  size = SIZE.iconButton,
  disabled = false,
  selected,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: keyof Palette;
  fill?: keyof Palette | "none";
  size?: number;
  disabled?: boolean;
  /** For toggles (mute, speaker): read out as selected. */
  selected?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        disabled,
        ...(selected === undefined ? {} : { selected }),
      }}
      disabled={disabled}
      hitSlop={Math.max(0, (SIZE.tap - size) / 2)}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          width: size,
          height: size,
          backgroundColor: fill === "none" ? "transparent" : colors[fill],
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon name={icon} tone={tone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: RADIUS.round,
    alignItems: "center",
    justifyContent: "center",
  },
});
