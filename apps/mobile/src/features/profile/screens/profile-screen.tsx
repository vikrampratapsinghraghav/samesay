import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useOnboarding } from "../../../app-shell/index.ts";
import { Banner, Button, Screen, Text, TextField, TopBar } from "../../../ui/index.ts";
import { useProfileForm } from "../hooks/use-profile-form.ts";

const TAKEN = "That username is taken. Try another.";

/**
 * Name and username. After sign-in it's step 1 of 2 (then setup); from Settings it edits and
 * goes back. Your family sees the name and finds you by the username.
 */
export function ProfileScreen({ mode = "onboarding" }: { mode?: "onboarding" | "edit" }) {
  const router = useRouter();
  const { setActive } = useOnboarding();
  const form = useProfileForm(() => {
    if (mode === "edit") router.back();
    else router.replace("/setup");
  });
  // Keep onboarding open through the setup step, even once the username is saved.
  useEffect(() => {
    if (mode === "onboarding") setActive(true);
  }, [mode, setActive]);

  const footer = (
    <Button
      label={mode === "edit" ? "Save" : "Continue"}
      disabled={!form.ready}
      busy={form.busy}
      onPress={form.save}
    />
  );
  return (
    <Screen scroll footer={footer}>
      {mode === "onboarding" ? (
        <>
          <Text variant="meta" tone="ink2">
            Step 1 of 2
          </Text>
          <Text variant="display" accessibilityRole="header">
            Who are you?
          </Text>
        </>
      ) : (
        <TopBar
          title="Edit profile"
          close
          onBack={() => {
            router.back();
          }}
        />
      )}
      <ProfileFields form={form} />
      {form.problem ? <Banner kind="error" message={form.problem} /> : null}
    </Screen>
  );
}

function ProfileFields({ form }: { form: ReturnType<typeof useProfileForm> }) {
  return (
    <>
      <TextField
        label="Your name"
        hint="We'll show this to your family."
        value={form.name}
        maxLength={40}
        autoComplete="name"
        textContentType="name"
        onChangeText={form.setName}
      />
      <TextField
        label="Username"
        hint={
          form.lockedUntil
            ? `You can change it again on ${form.lockedUntil.toLocaleDateString()}.`
            : "Family can find you by this. Letters, numbers and _."
        }
        error={form.taken ? TAKEN : null}
        value={form.username}
        editable={form.lockedUntil === null}
        maxLength={30}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="username"
        onChangeText={form.setUsername}
      />
    </>
  );
}
