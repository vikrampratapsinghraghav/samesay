import { useRouter } from "expo-router";
import { FlatList, StyleSheet, View } from "react-native";
import { usePlaceCall } from "../../../app-shell/index.ts";
import {
  Banner,
  EmptyState,
  Loading,
  Screen,
  ScreenError,
  SPACE,
  Text,
} from "../../../ui/index.ts";
import { CallHistoryItem } from "../components/call-history-item.tsx";
import { useCallHistory } from "../hooks/use-call-history.ts";

const LOAD_FAILED = "Couldn't load your calls. Check your connection and try again.";

/** The Calls tab: recent calls, newest first, with call back. */
export function CallsScreen() {
  const router = useRouter();
  const { query, rows } = useCallHistory();
  const calling = usePlaceCall();
  const body = query.isPending ? (
    <Loading label="Loading calls" />
  ) : query.isError ? (
    <ScreenError message={LOAD_FAILED} onRetry={() => void query.refetch()} />
  ) : rows.length === 0 ? (
    <EmptyState
      icon="call-outline"
      title="No calls yet"
      body="Start a call from any chat. Each of you hears the other in your own language."
    />
  ) : (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={({ item }) => (
        <CallHistoryItem
          row={item}
          onOpen={() => {
            router.push({ pathname: "/chat/[id]", params: { id: item.conversationId } });
          }}
          onCallBack={() => {
            calling.place(item.conversationId, item.name, item.type);
          }}
        />
      )}
    />
  );
  return (
    <Screen padded={false} edges={["top", "left", "right"]}>
      <View style={styles.head}>
        <Text variant="display">Calls</Text>
        {calling.error ? <Banner kind="error" message={calling.error} /> : null}
      </View>
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: SPACE.s5, paddingVertical: SPACE.s3, gap: SPACE.s2 },
});
