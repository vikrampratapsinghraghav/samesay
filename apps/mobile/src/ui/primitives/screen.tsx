import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { useTheme } from "../theme/theme.tsx";
import { SPACE, type Palette } from "../theme/tokens.ts";

/**
 * A full screen: safe areas, page colour, and the keyboard pushing content up. `scroll` for
 * forms; lists bring their own scrolling. `footer` stays above the keyboard (a Continue button).
 */
export function Screen({
  children,
  footer,
  scroll = false,
  padded = true,
  background = "page",
  edges = ["top", "bottom", "left", "right"],
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  background?: keyof Palette;
  edges?: Edge[];
}) {
  const { colors } = useTheme();
  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.grow, padded && styles.padded]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.grow, padded && styles.padded]}>{children}</View>
  );
  return (
    <SafeAreaView edges={edges} style={[styles.grow, { backgroundColor: colors[background] }]}>
      <KeyboardAvoidingView
        style={styles.grow}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {body}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grow: { flexGrow: 1, flex: 1 },
  padded: { paddingHorizontal: SPACE.s5, paddingTop: SPACE.s4, gap: SPACE.s4 },
  footer: {
    paddingHorizontal: SPACE.s5,
    paddingBottom: SPACE.s4,
    gap: SPACE.s3,
  },
});
