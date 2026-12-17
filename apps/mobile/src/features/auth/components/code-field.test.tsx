import { screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { type StyleProp, StyleSheet, type TextStyle } from "react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { CodeField } from "./code-field.tsx";

function Harness() {
  const [code, setCode] = useState("");
  return <CodeField value={code} onChange={setCode} invalid={false} />;
}

describe("CodeField", () => {
  it("keeps only six digits, as typed or auto-filled", async () => {
    await renderApp(<Harness />);
    const field = screen.getByLabelText("6-digit code");
    await userEvent.type(field, "12a3456789");
    expect(field.props.value).toBe("123456");
  });

  it("offers the code from Messages", async () => {
    await renderApp(<CodeField value="" onChange={jest.fn()} invalid />);
    const field = screen.getByLabelText("6-digit code");
    expect(field.props.textContentType).toBe("oneTimeCode");
    expect(field.props.autoComplete).toBe("sms-otp");
  });

  // iOS leaves a fully transparent view out of VoiceOver, so the field hides its text instead.
  it("stays visible to VoiceOver", async () => {
    await renderApp(<CodeField value="" onChange={jest.fn()} invalid={false} />);
    const field = screen.getByLabelText("6-digit code");
    const style: TextStyle = StyleSheet.flatten(field.props.style as StyleProp<TextStyle>) ?? {};
    expect(style.opacity ?? 1).toBe(1);
    expect(style.color).toBe("transparent");
  });
});
