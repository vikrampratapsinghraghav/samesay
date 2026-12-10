import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useTheme } from "../theme/theme.tsx";
import { MAX_FONT_SCALE, RADIUS, SIZE, SPACE, TYPE } from "../theme/tokens.ts";
import { IconButton } from "./icon-button.tsx";

/** The message box under a chat: grows to a few lines; Send appears enabled once there's text. */
export function Composer({
  placeholder,
  onSend,
  onTyping,
}: {
  placeholder: string;
  onSend: (text: string) => void;
  onTyping?: () => void;
}) {
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const ready = text.trim().length > 0;
  const send = () => {
    if (!ready) return;
    onSend(text.trim());
    setText("");
  };
  return (
    <View style={[styles.bar, { borderTopColor: colors.line, backgroundColor: colors.page }]}>
      <TextInput
        accessibilityLabel="Message"
        placeholder={placeholder}
        placeholderTextColor={colors.ink3}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        multiline
        value={text}
        onChangeText={(next) => {
          setText(next);
          onTyping?.();
        }}
        style={[styles.input, TYPE.message, { backgroundColor: colors.soft, color: colors.ink }]}
      />
      <IconButton
        icon="arrow-up"
        label="Send"
        onPress={send}
        disabled={!ready}
        tone="onAccent"
        fill="accent"
        size={SIZE.sendButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: SPACE.s2,
    paddingHorizontal: SPACE.s3,
    paddingVertical: SPACE.s2,
    borderTopWidth: SIZE.hairline,
  },
  input: {
    flex: 1,
    minHeight: SIZE.sendButton,
    maxHeight: SIZE.sendButton * 3,
    borderRadius: RADIUS.bubble,
    paddingHorizontal: SPACE.s4,
    paddingTop: SPACE.s3,
    paddingBottom: SPACE.s3,
  },
});
