import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { avatarTint, RADIUS, SIZE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

/** The first character, whole even when it's outside the basic plane (e.g. an emoji). */
function firstLetter(word: string): string {
  const code = word.codePointAt(0);
  return code === undefined ? "" : String.fromCodePoint(code);
}

/** "Aziz Karimov" → "AK"; one word → its first letter. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : [words[0]];
  return letters.map((w) => firstLetter(w ?? "").toUpperCase()).join("") || "?";
}

/** A person's initials on their warm tint, with an online dot when they're here now. */
export function Avatar({
  name,
  size = SIZE.avatarList,
  online = false,
}: {
  name: string;
  size?: number;
  online?: boolean;
}) {
  const { colors } = useTheme();
  const dot = Math.round(size / 4);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.circle, { width: size, height: size, backgroundColor: avatarTint(name) }]}
    >
      <Text variant={size > SIZE.avatarChat ? "name" : "meta"} tone="ink">
        {initials(name)}
      </Text>
      {online ? (
        <View
          testID="online-dot"
          style={[
            styles.dot,
            {
              width: dot,
              height: dot,
              backgroundColor: colors.online,
              borderColor: colors.page,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: RADIUS.round,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    position: "absolute",
    right: 0,
    bottom: 0,
    borderRadius: RADIUS.round,
    borderWidth: 2,
  },
});
