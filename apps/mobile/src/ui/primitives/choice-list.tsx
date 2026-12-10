import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, SPACE } from "../theme/tokens.ts";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

export type Choice = { value: string; label: string; detail?: string };

/** Pick one from a short list (language, report reason): a radio group for VoiceOver. */
export function ChoiceList({
  choices,
  value,
  onChange,
  label,
}: {
  choices: readonly Choice[];
  value: string | null;
  onChange: (value: string) => void;
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.list}>
      {choices.map((choice) => {
        const selected = choice.value === value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityLabel={choice.label}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => {
              onChange(choice.value);
            }}
            style={[styles.item, { backgroundColor: selected ? colors.accentSoft : colors.soft }]}
          >
            <View style={styles.text}>
              <Text variant="name">{choice.label}</Text>
              {choice.detail ? (
                <Text variant="secondary" tone="ink2">
                  {choice.detail}
                </Text>
              ) : null}
            </View>
            {selected ? <Icon name="checkmark-circle" tone="accent" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACE.s2 },
  item: {
    minHeight: SIZE.input,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.s4,
    paddingVertical: SPACE.s3,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.s3,
  },
  text: { flex: 1, gap: SPACE.s1 },
});
