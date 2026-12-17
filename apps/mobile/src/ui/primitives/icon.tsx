import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { useTheme } from "../theme/theme.tsx";
import { SIZE, type Palette } from "../theme/tokens.ts";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** An icon from the one icon set (Ionicons), coloured from the palette. Decorative: hidden from VoiceOver. */
export function Icon({
  name,
  tone = "ink",
  size = SIZE.icon,
}: {
  name: IconName;
  tone?: keyof Palette;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Ionicons
      name={name}
      size={size}
      color={colors[tone]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
