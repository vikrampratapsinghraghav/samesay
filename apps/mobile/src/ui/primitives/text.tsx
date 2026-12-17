import type { ReactNode } from "react";
import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { MAX_FONT_SCALE, TYPE, type Palette, type TypeVariant } from "../theme/tokens.ts";

type Tone = "ink" | "ink2" | "ink3" | "accent" | "errorText" | "warnText" | "onAccent" | "onCall";

export type AppTextProps = Omit<TextProps, "style"> & {
  variant?: TypeVariant;
  tone?: Tone;
  align?: "left" | "center" | "right";
  children: ReactNode;
};

/** All text in the app: one of the type scale's variants, a tone from the palette, Dynamic Type on. */
export function Text({
  variant = "message",
  tone = "ink",
  align,
  children,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  const color = colors[tone satisfies keyof Palette];
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[TYPE[variant], { color }, align ? { textAlign: align } : null]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
