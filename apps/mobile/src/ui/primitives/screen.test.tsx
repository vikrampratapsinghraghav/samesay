import { render, screen } from "@testing-library/react-native";
import { Text } from "./text.tsx";
import { Screen } from "./screen.tsx";

describe("Screen", () => {
  it("shows its content and footer, scrolling or not", async () => {
    await render(
      <Screen scroll footer={<Text>Footer</Text>}>
        <Text>Body</Text>
      </Screen>,
    );
    expect(screen.getByText("Body")).toBeOnTheScreen();
    expect(screen.getByText("Footer")).toBeOnTheScreen();
  });

  it("can skip padding", async () => {
    await render(
      <Screen padded={false} background="wash">
        <Text>Plain</Text>
      </Screen>,
    );
    expect(screen.getByText("Plain")).toBeOnTheScreen();
  });
});
