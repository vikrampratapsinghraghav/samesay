import { languageName, useMe, useSignOut } from "@samesay/core";
import { Avatar, Banner, Button, ListRow, Screen, Text } from "../../../ui/index.ts";

/** You and the way out. The full settings (voice, blocked people, delete account) come in M6. */
export function SettingsScreen() {
  const me = useMe();
  const signOut = useSignOut();
  const name = me.data?.name ?? "";
  return (
    <Screen
      padded
      footer={
        <Button
          label="Sign out"
          variant="danger"
          busy={signOut.isPending}
          onPress={() => {
            signOut.mutate();
          }}
        />
      }
    >
      <Text variant="display" accessibilityRole="header">
        Settings
      </Text>
      {me.data ? (
        <ListRow
          title={name}
          subtitle={`@${me.data.username} · ${languageName(me.data.lang)}`}
          leading={<Avatar name={name} />}
        />
      ) : null}
      {signOut.isError ? <Banner kind="error" message="Couldn't sign out. Try again." /> : null}
    </Screen>
  );
}
