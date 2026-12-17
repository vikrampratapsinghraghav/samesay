import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { SIZE, SPACE } from "../theme/tokens.ts";
import { Text } from "./text.tsx";

/** One tappable row: something on the left (avatar, icon), a title, a subtitle, and a trailing bit. */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  destructive = false,
}: {
  title: string;
  subtitle?: string | null | undefined;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  destructive?: boolean;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      {leading}
      <RowText title={title} subtitle={subtitle} destructive={destructive} />
      {trailing}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.soft }]}
    >
      {content}
    </Pressable>
  );
}

function RowText({
  title,
  subtitle,
  destructive,
}: {
  title: string;
  subtitle?: string | null | undefined;
  destructive: boolean;
}) {
  return (
    <View style={styles.text}>
      <Text variant="name" tone={destructive ? "errorText" : "ink"} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="secondary" tone="ink2" numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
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
    paddingVertical: SPACE.s3,
  },
  text: { flex: 1, gap: SPACE.s1 },
});
