import { ApiError } from "@samesay/core";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { createFakeCallKit, createFakeMedia, createFakePorts } from "../../../platform/index.ts";
import { CallScreen } from "./call-screen.tsx";

const mockBack = jest.fn();
const mockParams: { id: string } = { id: "" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

async function openCall(type: "audio" | "video" = "video", services = createTestServices()) {
  const [chat] = await services.api.listConversations();
  const call = await services.api.startCall(chat?.id ?? "", type);
  mockParams.id = call.id;
  const media = createFakeMedia();
  const kit = createFakeCallKit();
  await renderApp(<CallScreen />, {
    services,
    ports: createFakePorts({ calls: { media: media.media, callKit: kit.callKit } }),
  });
  return { services, call, chat, rooms: media.rooms, kit };
}

describe("CallScreen", () => {
  it("rings, connects when they answer, then shows the timer", async () => {
    const { services, call, chat } = await openCall();
    expect(await screen.findByText("Ringing…")).toBeOnTheScreen();
    expect(screen.getByText(chat?.other.name ?? "")).toBeOnTheScreen();
    expect(await screen.findByLabelText("Your video")).toBeOnTheScreen();
    await act(async () => {
      await services.api.answerCall(call.id, "their-phone");
    });
    expect(await screen.findByText("0:00")).toBeOnTheScreen();
  });

  it("cancels a ringing call from End, and says so", async () => {
    const { kit, call } = await openCall("audio");
    await screen.findByText("Ringing…");
    expect(screen.queryByRole("button", { name: "Flip" })).toBeNull();
    await userEvent.press(screen.getByRole("button", { name: "End" }));
    expect(await screen.findByText("Cancelled")).toBeOnTheScreen();
    expect(kit.log).toContainEqual({ kind: "end", id: call.id });
    await userEvent.press(screen.getByRole("button", { name: "Back to chat" }));
    expect(mockBack).toHaveBeenCalled();
  });

  it("controls the call and shows captions", async () => {
    const { rooms } = await openCall("video");
    await waitFor(() => {
      expect(rooms).toHaveLength(1);
    });
    await userEvent.press(screen.getByRole("button", { name: "Mute" }));
    expect(screen.getByRole("button", { name: "Mute" })).toBeSelected();
    await userEvent.press(screen.getByRole("button", { name: "Translate" }));
    expect(rooms[0]?.translate).toBe(false);
    await act(() => {
      rooms[0]?.options.onEvent({
        type: "caption",
        caption: { speaker: "someone", original: "Salom", translated: "Hello", lang: "en" },
      });
    });
    expect(screen.getByText("Hello")).toBeOnTheScreen();
  });

  it("offers Try again when the call drops", async () => {
    const { rooms } = await openCall("audio");
    await waitFor(() => {
      expect(rooms).toHaveLength(1);
    });
    await act(() => {
      rooms[0]?.options.onEvent({ type: "state", state: "ended" });
    });
    await userEvent.press(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(rooms).toHaveLength(2);
    });
  });

  it("says when the call can't be loaded", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "getCall")
      .mockRejectedValue(new ApiError({ status: 404, code: "NOT_FOUND", message: "No call" }));
    mockParams.id = "55555555-5555-4555-8555-555555555555";
    await renderApp(<CallScreen />, { services });
    expect(await screen.findByText(/Couldn't load this call/)).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(mockBack).toHaveBeenCalled();
  });
});
