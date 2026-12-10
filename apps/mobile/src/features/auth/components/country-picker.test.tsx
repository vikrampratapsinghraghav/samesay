import { countryByCode } from "@samesay/core";
import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { CountryPicker } from "./country-picker.tsx";

describe("CountryPicker", () => {
  it("picks a country and closes", async () => {
    const onPick = jest.fn();
    const onClose = jest.fn();
    await renderApp(
      <CountryPicker visible value={countryByCode("UZ")} onPick={onPick} onClose={onClose} />,
    );
    await userEvent.press(screen.getByRole("radio", { name: "United Arab Emirates" }));
    expect(onPick).toHaveBeenCalledWith("AE");
    expect(onClose).toHaveBeenCalled();
  });
});
