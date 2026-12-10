import { ApiError } from "@samesay/core";
import { screen, userEvent } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { createFakePorts } from "../../../platform/index.ts";
import { ChatsScreen, OFFLINE } from "./chats-screen.tsx";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

// A 4xx, so the query fails at once instead of retrying.
const failing = () =>
  Promise.reject(new ApiError({ status: 403, code: "FORBIDDEN", message: "x" }));

describe("ChatsScreen", () => {
  it("lists chats and opens one", async () => {
    const { services } = await renderApp(<ChatsScreen />);
    const chats = await services.api.listConversations();
    await userEvent.press(await screen.findByRole("button", { name: /^Mexriniso/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/chat/[id]",
      params: { id: chats.find((c) => c.other.name === "Mexriniso")?.id },
    });
  });

  it("says when you're offline", async () => {
    const ports = createFakePorts({
      network: {
        onChange: (listener) => {
          listener(false);
          return () => undefined;
        },
      },
    });
    await renderApp(<ChatsScreen />, { ports });
    expect(screen.getByText(OFFLINE)).toBeOnTheScreen();
  });

  it("offers Try again when the list can't load", async () => {
    const base = createTestServices();
    const services = { ...base, api: { ...base.api, listConversations: failing } };
    await renderApp(<ChatsScreen />, { services });
    expect(await screen.findByText(/Couldn't load your chats/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Try again" }));
  });

  it("invites someone when there are no chats", async () => {
    const base = createTestServices();
    const services = {
      ...base,
      api: { ...base.api, listConversations: () => Promise.resolve([]) },
    };
    await renderApp(<ChatsScreen />, { services });
    expect(await screen.findByText("No chats yet")).toBeOnTheScreen();
  });
});
