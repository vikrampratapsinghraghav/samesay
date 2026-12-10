import { useDeleteAccount, useSignOut } from "@samesay/core";
import { Banner, Button, Sheet, Text } from "../../../ui/index.ts";

const FAILED = "Couldn't delete your account. Check your connection and try again.";

/** Asks once more, then deletes the account (chats, calls and voice) and signs out. */
export function DeleteAccountSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const remove = useDeleteAccount();
  const signOut = useSignOut();
  return (
    <Sheet visible={visible} title="Delete your account?" onClose={onClose}>
      <Text variant="secondary" tone="ink2">
        Your profile, chats, calls and recorded voice are deleted for good. This can't be undone.
      </Text>
      {remove.isError ? <Banner kind="error" message={FAILED} /> : null}
      <Button
        label="Delete account"
        variant="danger"
        busy={remove.isPending || signOut.isPending}
        onPress={() => {
          remove.mutate(undefined, {
            onSuccess: () => {
              signOut.mutate();
            },
          });
        }}
      />
      <Button label="Cancel" variant="plain" onPress={onClose} />
    </Sheet>
  );
}
