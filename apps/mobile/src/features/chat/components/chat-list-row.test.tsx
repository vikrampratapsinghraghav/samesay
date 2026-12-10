import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { ChatListRow } from "./chat-list-row.tsx";

const chat = {
  id: "c1",
  name: "Mexriniso",
  preview: "Shall we talk?",
  time: "09:25",
  unread: 2,
  online: true,
};

describe("ChatListRow", () => {
  it("reads the whole row and opens the chat", async () => {
    const onPress = jest.fn();
    await renderApp(<ChatListRow chat={chat} onPress={onPress} />);
    expect(screen.getByText("2")).toBeOnTheScreen();
    await userEvent.press(
      screen.getByRole("button", { name: "Mexriniso, online. Shall we talk?. 09:25, 2 unread" }),
    );
    expect(onPress).toHaveBeenCalled();
  });

  it("has no badge when everything is read", async () => {
    await renderApp(
      <ChatListRow chat={{ ...chat, unread: 0, online: false }} onPress={jest.fn()} />,
    );
    expect(screen.queryByText("0")).toBeNull();
  });
});
