import { StyleSheet, View } from "react-native";
import { Avatar, IconButton, ListRow, SPACE, Text } from "../../../ui/index.ts";
import type { CallHistoryRow } from "../hooks/use-call-history.ts";

/** One past call: who, how it went, when, and a button to call back the same way. */
export function CallHistoryItem({
  row,
  onOpen,
  onCallBack,
}: {
  row: CallHistoryRow;
  onOpen: () => void;
  onCallBack: () => void;
}) {
  const how = row.type === "video" ? "video call" : "voice call";
  return (
    <ListRow
      title={row.name}
      subtitle={row.detail}
      destructive={row.missed}
      onPress={onOpen}
      accessibilityLabel={`${row.name}. ${row.detail}. ${row.time}`}
      accessibilityHint="Opens your chat"
      leading={<Avatar name={row.name} />}
      trailing={
        <View style={styles.end}>
          <Text variant="meta" tone="ink3">
            {row.time}
          </Text>
          <IconButton
            icon={row.type === "video" ? "videocam-outline" : "call-outline"}
            label={`Start a ${how} with ${row.name}`}
            tone="accent"
            fill="none"
            onPress={onCallBack}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  end: { flexDirection: "row", alignItems: "center", gap: SPACE.s2 },
});
