import type { Caption } from "@samesay/contracts";
import { StyleSheet, View } from "react-native";
import { RADIUS, SPACE, Text, useTheme } from "../../../ui/index.ts";

/** The last thing said, translated, with the original under it (live captions). */
export function CaptionCard({ caption, speaker }: { caption: Caption; speaker: string }) {
  const { colors } = useTheme();
  const main = caption.translated ?? caption.original;
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityLabel={`${speaker}: ${main}`}
      style={[styles.card, { backgroundColor: colors.captionBg }]}
    >
      <Text variant="meta" tone="onCall">
        {speaker}
      </Text>
      <Text variant="caption" tone="onCall">
        {main}
      </Text>
      {caption.translated !== null && caption.translated !== caption.original ? (
        <Text variant="original" tone="onCall">
          {caption.original}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: RADIUS.card, padding: SPACE.s4, gap: SPACE.s1 },
});
