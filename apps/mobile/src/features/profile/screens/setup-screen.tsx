import { languageName, useFeatures, useMe, useUpdateMe } from "@samesay/core";
import { appLanguageSchema, type AppLanguage } from "@samesay/contracts";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useOnboarding } from "../../../app-shell/index.ts";
import { Banner, Button, Screen, SelectField, Text, TopBar } from "../../../ui/index.ts";
import { LanguageSheet } from "../components/language-sheet.tsx";
import { VoiceCard } from "../components/voice-card.tsx";

/**
 * Step 2 of 2: the language you speak (PATCH /api/me) and your voice. Guests and switched-off
 * voice cloning skip the voice. Continue opens the app; from Settings, Save goes back.
 */
export function SetupScreen({ mode = "onboarding" }: { mode?: "onboarding" | "edit" }) {
  const router = useRouter();
  const me = useMe();
  const save = useUpdateMe();
  const features = useFeatures();
  const [picked, setPicked] = useState<AppLanguage | null>(null);
  const [picking, setPicking] = useState(false);
  const lang = picked ?? appLanguageSchema.catch("en").parse(me.data?.lang);
  const showVoice = me.data?.isGuest !== true && features.data?.voiceCloning !== false;
  const done = useFinish(mode, lang, save.mutate);

  return (
    <Screen
      scroll
      footer={
        <Button
          label={mode === "edit" ? "Save" : "Continue"}
          busy={save.isPending}
          onPress={done}
        />
      }
    >
      <SetupHeading mode={mode} onBack={router.back} />
      <SelectField
        label="I speak"
        value={languageName(lang)}
        onPress={() => {
          setPicking(true);
        }}
      />
      {showVoice ? <VoiceCard lang={lang} /> : null}
      {save.isError ? <Banner kind="error" message={save.error.message} /> : null}
      <LanguageSheet
        visible={picking}
        value={lang}
        onPick={setPicked}
        onClose={() => {
          setPicking(false);
        }}
      />
    </Screen>
  );
}

function SetupHeading({ mode, onBack }: { mode: "onboarding" | "edit"; onBack: () => void }) {
  if (mode === "edit") return <TopBar title="Language and voice" onBack={onBack} />;
  return (
    <>
      <Text variant="meta" tone="ink2">
        Step 2 of 2
      </Text>
      <Text variant="display" accessibilityRole="header">
        Set up
      </Text>
    </>
  );
}

/** Saves the language; onboarding then opens the app, Settings goes back. */
function useFinish(
  mode: "onboarding" | "edit",
  lang: AppLanguage,
  mutate: ReturnType<typeof useUpdateMe>["mutate"],
) {
  const onboarding = useOnboarding();
  const router = useRouter();
  return () => {
    mutate(
      { lang },
      {
        onSuccess: () => {
          if (mode === "edit") router.back();
          else onboarding.setActive(false);
        },
      },
    );
  };
}
