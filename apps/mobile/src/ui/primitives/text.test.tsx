import { render, screen } from "@testing-library/react-native";
import { Text } from "./text.tsx";

describe("Text", () => {
  it("shows its words", async () => {
    await render(<Text variant="title">Chats</Text>);
    expect(screen.getByText("Chats")).toBeOnTheScreen();
  });
});
