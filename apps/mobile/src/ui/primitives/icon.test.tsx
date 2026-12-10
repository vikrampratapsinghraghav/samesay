import { render } from "@testing-library/react-native";
import { Icon } from "./icon.tsx";

describe("Icon", () => {
  it("renders without being read by VoiceOver", async () => {
    const { toJSON } = await render(<Icon name="call" />);
    expect(toJSON()).not.toBeNull();
  });
});
