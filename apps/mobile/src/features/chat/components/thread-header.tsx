import { StyleSheet, View } from "react-native";
import { Avatar, IconButton, SIZE, SPACE, Text, useTheme } from "../../../ui/index.ts";

/** The top of a chat: back, who, how they are (typing, online, last seen), and the translate switch. */
export function ThreadHeader({
  name,
  status,
  online,
  translate,
  onBack,
  onToggleTranslate,
  onMore,
}: {
  name: string;
  status: string;
  online: boolean;
  translate: boolean;
  onBack: () => void;
  onToggleTranslate: () => void;
  onMore?: (() => void) | undefined;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { borderBottomColor: colors.line }]}>
      <IconButton icon="chevron-back" label="Back" onPress={onBack} fill="none" />
      <Avatar name={name || "?"} size={SIZE.avatarChat} online={online} />
      <View style={styles.who} accessible accessibilityRole="header">
        <Text variant="name" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="meta" tone={online ? "accent" : "ink3"} numberOfLines={1}>
          {status}
        </Text>
      </View>
      <IconButton
        icon="language-outline"
        label="Translate messages"
        selected={translate}
        tone={translate ? "accent" : "ink3"}
        fill="none"
        onPress={onToggleTranslate}
      />
      {onMore ? (
        <IconButton icon="ellipsis-horizontal" label="More" fill="none" onPress={onMore} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.s2,
    paddingHorizontal: SPACE.s2,
    paddingVertical: SPACE.s1,
    borderBottomWidth: SIZE.hairline,
  },
  who: { flex: 1 },
});
