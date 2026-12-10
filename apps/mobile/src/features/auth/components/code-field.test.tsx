import { screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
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
});
