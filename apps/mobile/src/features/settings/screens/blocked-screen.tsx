import { useBlocks, useBlockToggle } from "@samesay/core";
import type { PublicPerson } from "@samesay/contracts";
import { useRouter } from "expo-router";
import { FlatList } from "react-native";
import {
  Avatar,
  Button,
  EmptyState,
  ListRow,
  Loading,
  Screen,
  ScreenError,
  TopBar,
} from "../../../ui/index.ts";

const LOAD_FAILED = "Couldn't load blocked people. Check your connection and try again.";

function BlockedRow({ person }: { person: PublicPerson }) {
  const toggle = useBlockToggle();
  return (
    <ListRow
      title={person.name}
      subtitle={`@${person.username}`}
      leading={<Avatar name={person.name} />}
      trailing={
        <Button
          label="Unblock"
          variant="secondary"
          busy={toggle.isPending}
          accessibilityHint={`Lets ${person.name} message and call you again`}
          onPress={() => {
            toggle.mutate({ userId: person.id, blocked: false });
          }}
        />
      }
    />
  );
}

/** Settings → Blocked people: who you blocked, with Unblock. */
export function BlockedScreen() {
  const router = useRouter();
  const blocks = useBlocks();
  const body = blocks.isPending ? (
    <Loading label="Loading blocked people" />
  ) : blocks.isError ? (
    <ScreenError message={LOAD_FAILED} onRetry={() => void blocks.refetch()} />
  ) : blocks.data.length === 0 ? (
    <EmptyState
      icon="shield-checkmark-outline"
      title="No one is blocked"
      body="Block someone from the More menu in their chat. They can't message or call you."
    />
  ) : (
    <FlatList
      data={blocks.data}
      keyExtractor={(p) => p.id}
      renderItem={({ item }) => <BlockedRow person={item} />}
    />
  );
  return (
    <Screen padded={false}>
      <TopBar
        title="Blocked people"
        onBack={() => {
          router.back();
        }}
      />
      {body}
    </Screen>
  );
}
