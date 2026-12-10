import { StyleSheet, View } from "react-native";
import { SPACE } from "../theme/tokens.ts";
import { IconButton } from "./icon-button.tsx";
import { Text } from "./text.tsx";

/** The top of a pushed screen: Back (or Close for a sheet) and the screen's title. */
export function TopBar({
  title,
  onBack,
  close = false,
}: {
  title: string;
  onBack: () => void;
  close?: boolean;
}) {
  return (
    <View style={styles.bar}>
      <IconButton
        icon={close ? "close" : "chevron-back"}
        label={close ? "Close" : "Back"}
        fill="none"
        onPress={onBack}
      />
      <View style={styles.title} accessible accessibilityRole="header">
        <Text variant="name" numberOfLines={1}>
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SPACE.s2 },
  title: { flex: 1 },
});
