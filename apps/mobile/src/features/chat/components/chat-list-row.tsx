import { StyleSheet, View } from "react-native";
import { Avatar, Badge, ListRow, SPACE, Text } from "../../../ui/index.ts";
import type { ChatListItem } from "../hooks/use-chat-list.ts";

/** One chat in the list: who, their last words, when, and how many you haven't read. */
export function ChatListRow({ chat, onPress }: { chat: ChatListItem; onPress: () => void }) {
  const unread = chat.unread > 0 ? `, ${String(chat.unread)} unread` : "";
  const online = chat.online ? ", online" : "";
  return (
    <ListRow
      title={chat.name}
      subtitle={chat.preview}
      onPress={onPress}
      accessibilityLabel={`${chat.name}${online}. ${chat.preview}. ${chat.time}${unread}`}
      leading={<Avatar name={chat.name} online={chat.online} />}
      trailing={
        <View style={styles.end}>
          <Text variant="meta" tone={chat.unread > 0 ? "accent" : "ink3"}>
            {chat.time}
          </Text>
          {chat.unread > 0 ? <Badge count={chat.unread} /> : null}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  end: { alignItems: "flex-end", gap: SPACE.s1 },
});
