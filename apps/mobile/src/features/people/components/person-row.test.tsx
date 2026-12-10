import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { PersonRow } from "./person-row.tsx";

const zarina = {
  id: "00000000-0000-4000-8000-000000000017",
  name: "Zarina",
  username: "zarina",
  lang: "uz",
  lastSeenAt: null,
};

describe("PersonRow", () => {
  it("says who and what they read, and opens the chat", async () => {
    const onPress = jest.fn();
    await renderApp(<PersonRow person={zarina} onPress={onPress} />);
    await userEvent.press(
      screen.getByRole("button", { name: "Zarina, @zarina · Reads Oʻzbekcha" }),
    );
    expect(onPress).toHaveBeenCalled();
  });
});
