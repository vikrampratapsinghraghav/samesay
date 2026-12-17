import { fireEvent, render, screen } from "@testing-library/react-native";
import { SwitchRow } from "./switch-row.tsx";

describe("SwitchRow", () => {
  it("reports the new value", async () => {
    const onChange = jest.fn();
    await render(
      <SwitchRow
        label="Translate"
        hint="Hear them in your language"
        value={false}
        onChange={onChange}
      />,
    );
    await fireEvent(screen.getByLabelText("Translate"), "valueChange", true);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
