import type { ComponentRef, Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

export type TextFieldProps = Omit<TextInputProps, "style"> & {
  /** Shown above the field and read by VoiceOver. */
  label: string;
  /** Helper text under the field; replaced by `error` when there is one. */
  hint?: string | undefined;
  error?: string | null | undefined;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

/** A labelled input, 54 pt tall, with helper or error text under it. */
export function TextField({ label, hint, error, ref, ...input }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text variant="meta" tone="ink2">
        {label}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.ink3}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[
          styles.input,
          TYPE.message,
          { backgroundColor: colors.soft, color: colors.ink },
          error ? { borderColor: colors.errorText } : { borderColor: "transparent" },
        ]}
        {...input}
      />
      {error ? (
        <Text variant="meta" tone="errorText" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="meta" tone="ink3">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.s2 },
  input: {
    minHeight: SIZE.input,
    borderRadius: RADIUS.control,
    borderWidth: SIZE.hairline,
    paddingHorizontal: SPACE.s4,
  },
});
