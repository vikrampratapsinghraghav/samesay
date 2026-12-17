import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SIZE, SPACE } from "../theme/tokens.ts";
import type { IconName } from "./icon.tsx";
import { IconButton } from "./icon-button.tsx";
import { Text } from "./text.tsx";

/**
 * A 64-pt round call control with its name under it. `on` shows a toggle as switched on
 * (filled white); `end` is the red hang-up button.
 */
export function CallButton({
  icon,
  label,
  onPress,
  on,
  end = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  on?: boolean;
  end?: boolean;
}) {
  const fill = end ? "endCall" : on ? "onCall" : "callControl";
  return (
    <View style={styles.wrap}>
      <IconButton
        icon={icon}
        label={label}
        onPress={onPress}
        size={SIZE.callButton}
        fill={fill}
        tone={on && !end ? "callBg" : "onCall"}
        {...(on === undefined ? {} : { selected: on })}
      />
      <Text variant="meta" tone="onCall" align="center" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A row of call buttons, evenly spaced. */
export function CallControls({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: SPACE.s1, width: SIZE.callButton + SPACE.s4 },
  row: { flexDirection: "row", justifyContent: "space-evenly", flexWrap: "wrap", rowGap: SPACE.s4 },
});
