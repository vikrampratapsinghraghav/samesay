import { useVoice } from "@samesay/core";
import { StyleSheet, View } from "react-native";
import { Banner, Button, Icon, RADIUS, SPACE, Text, useTheme } from "../../../ui/index.ts";
import { useVoiceRecording } from "../hooks/use-voice-recording.ts";
import { clock, MIN_SECONDS, scriptFor } from "../model/voice.ts";

const MIC_DENIED = "Samesay can't use your microphone. Allow it in Settings, then try again.";

/** Your voice: a script to read, Start/Stop recording, and how your copy is getting on. */
export function VoiceCard({ lang }: { lang: string }) {
  const { colors } = useTheme();
  const voice = useVoice();
  const rec = useVoiceRecording();
  const mine = voice.data ?? null;
  const busy = rec.step === "recording" || rec.upload.isPending;
  const problem =
    rec.step === "denied"
      ? MIC_DENIED
      : rec.step === "failed"
        ? (rec.upload.error?.message ?? "Couldn't record. Try again.")
        : rec.remove.isError
          ? rec.remove.error.message
          : null;

  return (
    <View style={[styles.card, { backgroundColor: colors.wash }]}>
      <View style={styles.title}>
        <Icon name="mic-outline" tone="accent" />
        <Text variant="name" accessibilityRole="header">
          Your voice
        </Text>
      </View>
      <Text variant="secondary" tone="ink2">
        Read this out loud for 30 seconds. Your family will hear translations in your voice.
      </Text>
      <Text variant="message">{scriptFor(lang)}</Text>
      {busy ? (
        <Recording
          seconds={rec.seconds}
          enough={rec.enough}
          saving={rec.upload.isPending}
          onStop={rec.stop}
        />
      ) : (
        <Idle rec={rec} status={mine?.status ?? null} problem={problem} />
      )}
    </View>
  );
}

function Idle({
  rec,
  status,
  problem,
}: {
  rec: ReturnType<typeof useVoiceRecording>;
  status: "processing" | "ready" | "failed" | null;
  problem: string | null;
}) {
  return (
    <>
      {problem ? <Banner kind="error" message={problem} /> : null}
      <VoiceStatus status={status} />
      <Button
        label={status || rec.step === "failed" ? "Record again" : "Start recording"}
        icon="mic"
        variant={status === "ready" ? "secondary" : "primary"}
        onPress={rec.start}
      />
      {status ? (
        <Button
          label="Delete my voice"
          variant="plain"
          busy={rec.remove.isPending}
          onPress={() => {
            rec.resetStep();
            rec.remove.mutate();
          }}
        />
      ) : null}
    </>
  );
}

function Recording({
  seconds,
  enough,
  saving,
  onStop,
}: {
  seconds: number;
  enough: boolean;
  saving: boolean;
  onStop: () => void;
}) {
  return (
    <>
      <Text
        variant="title"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Recording, ${clock(seconds)}`}
      >
        {clock(seconds)}
      </Text>
      {!enough && !saving ? (
        <Text variant="secondary" tone="ink2">
          Keep reading: at least {MIN_SECONDS} seconds.
        </Text>
      ) : null}
      <Button
        label="Stop recording"
        icon="stop"
        disabled={!enough}
        busy={saving}
        onPress={onStop}
      />
    </>
  );
}

function VoiceStatus({ status }: { status: "processing" | "ready" | "failed" | null }) {
  if (status === "processing")
    return (
      <Text variant="secondary">{"Saved. We're making your voice; it takes a few minutes."}</Text>
    );
  if (status === "ready")
    return <Text variant="secondary">Your family hears you in your own voice.</Text>;
  if (status === "failed")
    return <Banner kind="error" message="Your voice didn't work out. Record it again." />;
  return (
    <Text variant="meta" tone="ink2">
      By recording, you agree Samesay makes a copy of your voice to speak your translated words in
      calls. You can delete it any time.
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.card, padding: SPACE.s5, gap: SPACE.s3 },
  title: { flexDirection: "row", alignItems: "center", gap: SPACE.s2 },
});
