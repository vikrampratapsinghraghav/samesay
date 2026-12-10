import { languageName, useFeatures, useMe, useUpdateMe } from "@samesay/core";
import { appLanguageSchema, type AppLanguage } from "@samesay/contracts";
import { useState } from "react";
import { useOnboarding } from "../../../app-shell/index.ts";
import { Banner, Button, Screen, SelectField, Text } from "../../../ui/index.ts";
import { LanguageSheet } from "../components/language-sheet.tsx";
import { VoiceCard } from "../components/voice-card.tsx";

/**
 * Step 2 of 2: the language you speak (PATCH /api/me) and your voice. Guests and switched-off
 * voice cloning skip the voice. Continue opens the app.
 */
export function SetupScreen() {
  const onboarding = useOnboarding();
  const me = useMe();
  const save = useUpdateMe();
  const features = useFeatures();
  const [picked, setPicked] = useState<AppLanguage | null>(null);
  const [picking, setPicking] = useState(false);
  const lang = picked ?? appLanguageSchema.catch("en").parse(me.data?.lang);
  const showVoice = me.data?.isGuest !== true && features.data?.voiceCloning !== false;
  // Saved: the gate now opens the app.
  const done = () => {
    save.mutate(
      { lang },
      {
        onSuccess: () => {
          onboarding.setActive(false);
        },
      },
    );
  };

  return (
    <Screen scroll footer={<Button label="Continue" busy={save.isPending} onPress={done} />}>
      <Text variant="meta" tone="ink2">
        Step 2 of 2
      </Text>
      <Text variant="display" accessibilityRole="header">
        Set up
      </Text>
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
