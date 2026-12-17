import { useRouter } from "expo-router";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useOnline } from "../../../platform/index.ts";
import {
  Banner,
  EmptyState,
  IconButton,
  Loading,
  Screen,
  ScreenError,
  SPACE,
  Text,
  useTheme,
} from "../../../ui/index.ts";
import { ChatListRow } from "../components/chat-list-row.tsx";
import { useChatList } from "../hooks/use-chat-list.ts";

export const OFFLINE = "You're offline. Messages send when you're back online.";
const LOAD_FAILED = "Couldn't load your chats. Check your connection and try again.";

/** Chats: everyone you talk to, newest first, live. Pull down to refresh. */
export function ChatsScreen() {
  const online = useOnline();
  const router = useRouter();
  return (
    <Screen padded={false} edges={["top", "left", "right"]}>
      <View style={styles.head}>
        <View style={styles.title}>
          <Text variant="display" accessibilityRole="header">
            Chats
          </Text>
          <IconButton
            icon="create-outline"
            label="New chat"
            onPress={() => {
              router.push("/new-chat");
            }}
          />
        </View>
        {online ? null : <Banner message={OFFLINE} />}
      </View>
      <ChatsBody />
    </Screen>
  );
}

function ChatsBody() {
  const router = useRouter();
  const { colors } = useTheme();
  const { query, items } = useChatList();
  if (query.isPending) return <Loading label="Loading chats" />;
  if (query.isError) {
    return <ScreenError message={LOAD_FAILED} onRetry={() => void query.refetch()} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon="chatbubbles-outline"
        title="No chats yet"
        body="Invite someone in your family. They'll read your messages in their language."
        action={{
          label: "Find or invite someone",
          onPress: () => {
            router.push("/new-chat");
          },
        }}
      />
    );
  }
  return (
    <FlatList
      data={items}
      keyExtractor={(chat) => chat.id}
      renderItem={({ item }) => (
        <ChatListRow
          chat={item}
          onPress={() => {
            router.push({ pathname: "/chat/[id]", params: { id: item.id } });
          }}
        />
      )}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.accent}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  head: {
    paddingHorizontal: SPACE.s5,
    paddingTop: SPACE.s4,
    paddingBottom: SPACE.s2,
    gap: SPACE.s3,
  },
});
