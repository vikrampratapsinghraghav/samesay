import { screen, userEvent } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { CallHistoryItem } from "./call-history-item.tsx";

const row = {
  key: "k",
  conversationId: "c",
  name: "Dad",
  missed: true,
  type: "video" as const,
  detail: "Missed · Video",
  time: "09:12",
};

describe("CallHistoryItem", () => {
  it("opens the chat or calls back", async () => {
    const onOpen = jest.fn();
    const onCallBack = jest.fn();
    await renderApp(<CallHistoryItem row={row} onOpen={onOpen} onCallBack={onCallBack} />);
    await userEvent.press(screen.getByLabelText("Dad. Missed · Video. 09:12"));
    await userEvent.press(screen.getByRole("button", { name: "Start a video call with Dad" }));
    expect(onOpen).toHaveBeenCalled();
    expect(onCallBack).toHaveBeenCalled();
  });

  it("offers a voice call back for a voice call", async () => {
    await renderApp(
      <CallHistoryItem
        row={{ ...row, type: "audio", missed: false, detail: "Outgoing · Voice" }}
        onOpen={jest.fn()}
        onCallBack={jest.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Start a voice call with Dad" })).toBeOnTheScreen();
  });
});
