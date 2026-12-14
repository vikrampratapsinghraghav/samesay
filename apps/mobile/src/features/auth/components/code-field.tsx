import { StyleSheet, TextInput, View } from "react-native";
import { RADIUS, SIZE, SPACE, Text, TYPE, useTheme } from "../../../ui/index.ts";
import { cleanCode } from "../model/phone-problem.ts";

const BOXES = [0, 1, 2, 3, 4, 5];

/**
 * The 6-digit code: one real field (so iOS offers the code from Messages and VoiceOver reads one
 * control), drawn as six boxes.
 */
export function CodeField({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (code: string) => void;
  invalid: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <TextInput
        accessibilityLabel="6-digit code"
        value={value}
        onChangeText={(text) => {
          onChange(cleanCode(text));
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={6}
        autoFocus
        caretHidden
        selectionColor="transparent"
        style={styles.hidden}
      />
      <View style={styles.row} pointerEvents="none" importantForAccessibility="no-hide-descendants">
        {BOXES.map((i) => (
          <View
            key={i}
            style={[
              styles.box,
              {
                backgroundColor: colors.soft,
                borderColor: invalid
                  ? colors.errorText
                  : i === value.length
                    ? colors.accent
                    : colors.soft,
              },
            ]}
          >
            <Text variant="title">{value[i] ?? ""}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The real field covers the boxes so a tap anywhere focuses it. Its text is transparent, not the
  // field: iOS leaves a view with opacity 0 out of VoiceOver.
  hidden: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
    color: "transparent",
    backgroundColor: "transparent",
    ...TYPE.title,
  },
  row: { flexDirection: "row", gap: SPACE.s2, justifyContent: "space-between" },
  box: {
    flex: 1,
    height: SIZE.input,
    borderRadius: RADIUS.control,
    borderWidth: SIZE.hairline * 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
