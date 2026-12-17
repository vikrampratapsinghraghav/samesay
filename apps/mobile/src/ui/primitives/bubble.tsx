import type { BubbleStatus } from "@samesay/core";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, SPACE } from "../theme/tokens.ts";
import { Icon, type IconName } from "./icon.tsx";
import { Text } from "./text.tsx";

export type BubbleProps = {
  side: "mine" | "theirs";
  /** In the reader's language; missing while it is being translated. */
  text?: string;
  /** The other language, smaller, under the line. */
  original?: string;
  originalLanguage?: string;
  translating?: boolean;
  status?: BubbleStatus;
  failedLabel?: string;
  time: string;
  onRetry?: () => void;
};

const TICKS: Record<BubbleStatus, { icon: IconName; words: string }> = {
  pending: { icon: "time-outline", words: "Sending" },
  sent: { icon: "checkmark", words: "Sent" },
  read: { icon: "checkmark-done", words: "Read" },
  failed: { icon: "alert-circle", words: "Not sent" },
};

/** What VoiceOver reads for one message: who, what, the other language, when, how far. */
export function bubbleLabel(p: BubbleProps): string {
  const who = p.side === "mine" ? "You" : "They";
  const parts = [`${who}: ${p.text ?? p.original ?? ""}`];
  if (p.translating) parts.push("Translating");
  else if (p.text && p.original) parts.push(`${p.originalLanguage ?? "Original"}: ${p.original}`);
  parts.push(p.time);
  if (p.status)
    parts.push(p.status === "failed" ? (p.failedLabel ?? "Not sent") : TICKS[p.status].words);
  return parts.join(". ");
}

/** One message: the reader's language on top, the other underneath (SPEC 4.10). */
export function Bubble(props: BubbleProps) {
  const { colors } = useTheme();
  const mine = props.side === "mine";
  const ink = mine ? "onAccent" : "ink";
  return (
    <View style={[styles.row, mine ? styles.mine : styles.theirs]}>
      <View
        accessible
        accessibilityLabel={bubbleLabel(props)}
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: colors.accent, borderBottomRightRadius: RADIUS.bubbleTail }
            : { backgroundColor: colors.soft, borderBottomLeftRadius: RADIUS.bubbleTail },
        ]}
      >
        {props.text !== undefined ? <Text tone={ink}>{props.text}</Text> : null}
        <Underneath {...props} />
        <Meta {...props} />
      </View>
      {props.status === "failed" && props.onRetry ? (
        <Retry label={props.failedLabel ?? "Not sent"} onPress={props.onRetry} />
      ) : null}
    </View>
  );
}

function Underneath({ side, original, originalLanguage, translating }: BubbleProps) {
  if (original === undefined) return null;
  const tone = side === "mine" ? "onAccent" : "ink2";
  return (
    <View style={styles.under}>
      {translating ? (
        <Text variant="meta" tone={tone}>
          Translating…
        </Text>
      ) : null}
      <Text variant="original" tone={tone}>
        {original}
      </Text>
      {originalLanguage ? (
        <Text variant="meta" tone={tone}>
          {originalLanguage}
        </Text>
      ) : null}
    </View>
  );
}

function Meta({ side, time, status }: BubbleProps) {
  const tone = side === "mine" ? "onAccent" : "ink3";
  return (
    <View style={styles.meta}>
      <Text variant="meta" tone={tone}>
        {time}
      </Text>
      {status && status !== "failed" ? (
        <Icon name={TICKS[status].icon} tone={tone} size={SIZE.iconSmall} />
      ) : null}
    </View>
  );
}

function Retry({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. Try again`}
      onPress={onPress}
      hitSlop={SPACE.s2}
      style={styles.retry}
    >
      <Icon name="alert-circle" tone="errorText" size={SIZE.iconSmall} />
      <Text variant="meta" tone="errorText">
        {`${label} · Try again`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SPACE.s4, paddingVertical: SPACE.s1, gap: SPACE.s1 },
  mine: { alignItems: "flex-end" },
  theirs: { alignItems: "flex-start" },
  bubble: {
    maxWidth: "82%",
    borderRadius: RADIUS.bubble,
    paddingHorizontal: SPACE.s3,
    paddingVertical: SPACE.s2,
    gap: SPACE.s1,
  },
  under: { gap: SPACE.s1 / 2, opacity: 0.85 },
  meta: { flexDirection: "row", alignItems: "center", gap: SPACE.s1, alignSelf: "flex-end" },
  retry: { flexDirection: "row", alignItems: "center", gap: SPACE.s1, minHeight: SIZE.tap },
});
