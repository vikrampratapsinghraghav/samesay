import { screen, userEvent } from "@testing-library/react-native";
import { useState } from "react";
import { Text } from "react-native";
import { renderApp } from "./testing.tsx";

let broken = true;
function Fragile() {
  const [, rerender] = useState(0);
  if (broken) throw new Error("boom");
  return (
    <Text
      onPress={() => {
        rerender(1);
      }}
    >
      All good
    </Text>
  );
}

describe("ErrorBoundary", () => {
  it("shows a way back instead of a blank app when a screen crashes", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    jest.spyOn(console, "log").mockImplementation(() => undefined);
    await renderApp(<Fragile />);
    expect(screen.getByText("Something went wrong on this screen.")).toBeOnTheScreen();
    broken = false;
    await userEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("All good")).toBeOnTheScreen();
  });
});
