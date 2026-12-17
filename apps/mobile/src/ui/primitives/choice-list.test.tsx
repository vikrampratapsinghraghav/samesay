import { render, screen, userEvent } from "@testing-library/react-native";
import { ChoiceList } from "./choice-list.tsx";

describe("ChoiceList", () => {
  it("marks the chosen one and reports a new pick", async () => {
    const onChange = jest.fn();
    await render(
      <ChoiceList
        label="Language"
        value="en"
        onChange={onChange}
        choices={[
          { value: "en", label: "English" },
          { value: "uz", label: "Oʻzbekcha", detail: "Uzbek" },
        ]}
      />,
    );
    expect(screen.getByRole("radio", { name: "English" })).toBeSelected();
    await userEvent.setup().press(screen.getByRole("radio", { name: "Oʻzbekcha" }));
    expect(onChange).toHaveBeenCalledWith("uz");
  });
});
