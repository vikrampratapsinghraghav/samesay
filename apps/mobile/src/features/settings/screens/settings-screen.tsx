import { languageName, useMe, useSignOut, useVoice } from "@samesay/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Avatar, Banner, Button, ListRow, Screen, Text } from "../../../ui/index.ts";
import { DeleteAccountSheet } from "../components/delete-account-sheet.tsx";
import { voiceWords } from "../model/voice-words.ts";

/** You, your language and voice, blocked people, privacy, and the ways out. */
export function SettingsScreen() {
  const signOut = useSignOut();
  const [deleting, setDeleting] = useState(false);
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
      <SettingsRows
        onDelete={() => {
          setDeleting(true);
        }}
      />
      {signOut.isError ? <Banner kind="error" message="Couldn't sign out. Try again." /> : null}
      <DeleteAccountSheet
        visible={deleting}
        onClose={() => {
          setDeleting(false);
        }}
      />
    </Screen>
  );
}

type Path = "/edit-profile" | "/language-voice" | "/blocked" | "/privacy";

function SettingsRows({ onDelete }: { onDelete: () => void }) {
  const me = useMe();
  const voice = useVoice();
  const router = useRouter();
  const open = (path: Path) => () => {
    router.push(path);
  };
  const name = me.data?.name ?? "";
  return (
    <>
      {me.data ? (
        <>
          <ListRow
            title={name}
            subtitle={`@${me.data.username}`}
            leading={<Avatar name={name} />}
            accessibilityHint="Edit your profile"
            onPress={open("/edit-profile")}
          />
          <ListRow
            title="Language and voice"
            subtitle={`${languageName(me.data.lang)} · ${voiceWords(voice.data?.status)}`}
            onPress={open("/language-voice")}
          />
        </>
      ) : null}
      <ListRow title="Blocked people" onPress={open("/blocked")} />
      <ListRow title="Privacy and your data" onPress={open("/privacy")} />
      <ListRow title="Delete account" destructive onPress={onDelete} />
    </>
  );
}
