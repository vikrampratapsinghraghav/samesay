import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { RADIUS, SIZE, SPACE } from "../theme/tokens.ts";
import { Button } from "./button.tsx";
import { Icon, type IconName } from "./icon.tsx";
import { Text } from "./text.tsx";

/** Waiting for something: a spinner with words for VoiceOver. */
export function Loading({ label = "Loading" }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={styles.center}
      accessible
      accessibilityLabel={label}
      accessibilityRole="progressbar"
    >
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

/** Nothing here yet: an icon, a line and maybe the action that fills it. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} tone="accent" size={SIZE.iconLarge} />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      {body ? (
        <Text variant="secondary" tone="ink2" align="center">
          {body}
        </Text>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

/** A screen that couldn't load: what happened, in plain words, and Try again. */
export function ScreenError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center} accessibilityRole="alert">
      <Icon name="warning-outline" tone="errorText" size={SIZE.iconLarge} />
      <Text variant="secondary" tone="ink2" align="center">
        {message}
      </Text>
      {onRetry ? <Button label="Try again" onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACE.s3,
    padding: SPACE.s6,
  },
  tile: {
    width: SIZE.tile,
    height: SIZE.tile,
    borderRadius: RADIUS.card,
    alignItems: "center",
    justifyContent: "center",
  },
});
