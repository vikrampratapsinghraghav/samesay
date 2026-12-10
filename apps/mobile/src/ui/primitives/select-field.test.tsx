import { render, screen, userEvent } from "@testing-library/react-native";
import { SelectField } from "./select-field.tsx";

describe("SelectField", () => {
  it("reads its label and value, and opens the picker", async () => {
    const onPress = jest.fn();
    await render(<SelectField label="Country" value="Uzbekistan +998" onPress={onPress} />);
    await userEvent.press(screen.getByRole("button", { name: "Country: Uzbekistan +998" }));
    expect(onPress).toHaveBeenCalled();
  });
});
