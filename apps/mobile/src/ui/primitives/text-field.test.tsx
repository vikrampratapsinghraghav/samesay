import { render, screen, userEvent } from "@testing-library/react-native";
import { TextField } from "./text-field.tsx";

describe("TextField", () => {
  it("takes typing and shows its hint", async () => {
    const onChangeText = jest.fn();
    await render(
      <TextField
        label="Your name"
        hint="Shown to people you chat with"
        onChangeText={onChangeText}
      />,
    );
    expect(screen.getByText("Shown to people you chat with")).toBeOnTheScreen();
    await userEvent.setup().type(screen.getByLabelText("Your name"), "Aziz");
    expect(onChangeText).toHaveBeenLastCalledWith("Aziz");
  });

  it("shows an error instead of the hint", async () => {
    await render(
      <TextField label="Username" hint="3 to 30 letters" error="That username is taken" />,
    );
    expect(screen.getByText("That username is taken")).toBeOnTheScreen();
    expect(screen.queryByText("3 to 30 letters")).not.toBeOnTheScreen();
  });
});
