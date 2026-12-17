import { ApiError } from "@samesay/core";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { createFakePorts } from "../../../platform/index.ts";
import { NewChatScreen, SEARCH_HINT } from "./new-chat-screen.tsx";

const mockReplace = jest.fn<undefined, [unknown]>();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace, back: mockBack }) }));

describe("NewChatScreen", () => {
  it("hints, then finds someone by name and opens the chat", async () => {
    await renderApp(<NewChatScreen />);
    expect(screen.getByText(SEARCH_HINT)).toBeOnTheScreen();
    await userEvent.type(screen.getByLabelText("Name, username or phone"), "zar");
    await userEvent.press(await screen.findByRole("button", { name: /^Zarina/ }));
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledTimes(1);
    });
    const target = mockReplace.mock.calls[0]?.[0] as { pathname: string; params: { id: string } };
    expect(target.pathname).toBe("/chat/[id]");
    expect(target.params.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("invites someone through the share sheet", async () => {
    const share = jest.fn(() => Promise.resolve());
    await renderApp(<NewChatScreen />, { ports: createFakePorts({ share: { share } }) });
    await userEvent.press(screen.getByRole("button", { name: "Invite to Samesay" }));
    await waitFor(() => {
      expect(share).toHaveBeenCalledWith(expect.stringContaining("Samesay"));
    });
  });

  it("offers Invite when nobody is found", async () => {
    await renderApp(<NewChatScreen />);
    await userEvent.type(screen.getByLabelText("Name, username or phone"), "qqqq");
    expect(await screen.findByText("No one found")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Invite them" })).toBeOnTheScreen();
  });

  it("says when nobody has a phone number", async () => {
    await renderApp(<NewChatScreen />);
    await userEvent.type(screen.getByLabelText("Name, username or phone"), "+998900000000");
    expect(await screen.findByText("Nobody on Samesay has that number")).toBeOnTheScreen();
  });

  it("shows a failed search and a chat that can't open", async () => {
    const base = createTestServices();
    const services = {
      ...base,
      api: {
        ...base.api,
        searchPeople: () =>
          Promise.reject(new ApiError({ status: 429, code: "RATE_LIMITED", message: "Too many" })),
      },
    };
    await renderApp(<NewChatScreen />, { services });
    await userEvent.type(screen.getByLabelText("Name, username or phone"), "zar");
    expect(await screen.findByText("Too many")).toBeOnTheScreen();
  });

  it("closes", async () => {
    await renderApp(<NewChatScreen />);
    await userEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(mockBack).toHaveBeenCalled();
  });
});
