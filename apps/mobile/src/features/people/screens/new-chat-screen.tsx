import { useMe } from "@samesay/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { usePorts } from "../../../platform/index.ts";
import {
  Banner,
  EmptyState,
  IconButton,
  ListRow,
  Loading,
  Screen,
  SPACE,
  Text,
  TextField,
} from "../../../ui/index.ts";
import { PersonRow } from "../components/person-row.tsx";
import { useFindPeople, type FindResult } from "../hooks/use-find-people.ts";
import { useStartChat } from "../hooks/use-start-chat.ts";
import { inviteMessage } from "../model/search-mode.ts";

export const SEARCH_HINT = "Type 3 or more letters of a name or username, or a whole phone number.";

/** New chat: find someone by name, username or phone number, or invite them. */
export function NewChatScreen() {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const chat = useStartChat();
  const invite = useInvite();
  return (
    <Screen padded={false}>
      <View style={styles.head}>
        <IconButton
          icon="close"
          label="Close"
          fill="none"
          onPress={() => {
            router.back();
          }}
        />
        <Text variant="title" accessibilityRole="header">
          New chat
        </Text>
      </View>
      <View style={styles.search}>
        <TextField
          label="Name, username or phone"
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          returnKeyType="search"
        />
        {chat.error ? <Banner kind="error" message={chat.error} /> : null}
      </View>
      <ListRow
        title="Invite to Samesay"
        subtitle="Send a message with how to find you"
        leading={
          <IconButton
            icon="person-add-outline"
            label="Invite"
            fill="accentSoft"
            tone="accent"
            onPress={invite}
          />
        }
        onPress={invite}
      />
      <Results result={useFindPeople(typed)} onOpen={chat.start} onInvite={invite} />
    </Screen>
  );
}

function useInvite() {
  const { share } = usePorts();
  const me = useMe();
  return () => void share.share(inviteMessage(me.data?.username));
}

function Results({
  result,
  onOpen,
  onInvite,
}: {
  result: FindResult;
  onOpen: (username: string) => void;
  onInvite: () => void;
}) {
  switch (result.state) {
    case "hint":
      return (
        <View style={styles.hint}>
          <Text variant="secondary" tone="ink2" align="center">
            {SEARCH_HINT}
          </Text>
        </View>
      );
    case "loading":
      return <Loading label="Searching" />;
    case "error":
      return (
        <View style={styles.search}>
          <Banner kind="error" message={result.message} />
        </View>
      );
    case "nobody":
      return (
        <EmptyState
          icon="search-outline"
          title={result.byPhone ? "Nobody on Samesay has that number" : "No one found"}
          body="Invite them, and they'll read your messages in their language."
          action={{ label: "Invite them", onPress: onInvite }}
        />
      );
    case "found":
      return <PeopleList people={result.people} onOpen={onOpen} />;
  }
}

function PeopleList({
  people,
  onOpen,
}: {
  people: Extract<FindResult, { state: "found" }>["people"];
  onOpen: (username: string) => void;
}) {
  return (
    <FlatList
      data={people}
      keyExtractor={(p) => p.id}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <PersonRow
          person={item}
          onPress={() => {
            onOpen(item.username);
          }}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingHorizontal: SPACE.s2 },
  search: { paddingHorizontal: SPACE.s5, paddingVertical: SPACE.s2, gap: SPACE.s2 },
  hint: { paddingHorizontal: SPACE.s6, paddingTop: SPACE.s6 },
});
