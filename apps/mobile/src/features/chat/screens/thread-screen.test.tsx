import { ApiError } from "@samesay/core";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { ThreadScreen, TRANSLATION_PAUSED } from "./thread-screen.tsx";

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockParams: { id: string } = { id: "" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
  useLocalSearchParams: () => mockParams,
}));

async function openChat(name: string, services = createTestServices()) {
  const chats = await services.api.listConversations();
  mockParams.id = chats.find((c) => c.other.name === name)?.id ?? "";
  return renderApp(<ThreadScreen />, { services });
}

describe("ThreadScreen", () => {
  it("shows the chat in both languages and goes back", async () => {
    await openChat("Mexriniso");
    expect(await screen.findByText("Great, I'll wait!")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("blocks from the More sheet and leaves the chat", async () => {
    mockBack.mockClear();
    const { services } = await openChat("Mexriniso");
    const block = jest.spyOn(services.api, "block");
    await userEvent.press(await screen.findByRole("button", { name: "More" }));
    await userEvent.press(screen.getByRole("button", { name: "Block Mexriniso" }));
    await userEvent.press(screen.getByRole("button", { name: "Block" }));
    await waitFor(() => {
      expect(mockBack).toHaveBeenCalled();
    });
    expect(block).toHaveBeenCalledTimes(1);
  });

  it("starts a video call from the header", async () => {
    await openChat("Dad");
    await userEvent.press(await screen.findByRole("button", { name: "Video call" }));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/call/[id]" }));
    });
  });

  it("sends a message and sees the reply", async () => {
    await openChat("Dad");
    await screen.findByText("How are you?");
    await userEvent.type(screen.getByLabelText("Message"), "Hello Dad");
    await userEvent.press(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Hello Dad")).toBeOnTheScreen();
    expect(await screen.findByText("Rahmat!")).toBeOnTheScreen();
  });

  it("translates a message again with Try again", async () => {
    const { services } = await openChat("James");
    const retry = jest.spyOn(services.api, "retryMessage");
    await userEvent.press(await screen.findByRole("button", { name: "Not translated. Try again" }));
    await waitFor(() => {
      expect(retry).toHaveBeenCalled();
    });
  });

  it("shows what was written when translation is switched off", async () => {
    await openChat("Mexriniso");
    await screen.findByText("Great, I'll wait!");
    await userEvent.press(screen.getByRole("button", { name: "Translate messages" }));
    expect(screen.queryByText("Oʻzbekcha")).toBeNull();
  });

  it("says when translation is paused", async () => {
    const base = createTestServices();
    const services = {
      ...base,
      api: {
        ...base.api,
        getFeatures: () => Promise.resolve({ calls: true, translation: false, voiceCloning: true }),
      },
    };
    await openChat("Dad", services);
    expect(await screen.findByText(TRANSLATION_PAUSED)).toBeOnTheScreen();
  });

  it("offers Try again when the chat can't load", async () => {
    const base = createTestServices();
    const fail = () =>
      Promise.reject(new ApiError({ status: 403, code: "FORBIDDEN", message: "x" }));
    const services = { ...base, api: { ...base.api, getTimeline: fail } };
    await openChat("Dad", services);
    expect(await screen.findByText(/Couldn't load this chat/)).toBeOnTheScreen();
    await act(async () => {
      await userEvent.press(screen.getByRole("button", { name: "Try again" }));
    });
  });
});
