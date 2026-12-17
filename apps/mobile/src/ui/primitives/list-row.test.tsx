import { render, screen, userEvent } from "@testing-library/react-native";
import { ListRow } from "./list-row.tsx";

describe("ListRow", () => {
  it("is a button when it has an action", async () => {
    const onPress = jest.fn();
    await render(<ListRow title="Dilnoza" subtitle="Salom!" onPress={onPress} />);
    await userEvent.setup().press(screen.getByRole("button", { name: "Dilnoza" }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByText("Salom!")).toBeOnTheScreen();
  });

  it("is plain text without one", async () => {
    await render(<ListRow title="Version" subtitle="2.0.0" destructive />);
    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });
});
