import { ApiError } from "@samesay/core";
import { act, waitFor } from "@testing-library/react-native";
import { createFakeCallKit, createFakePorts } from "../platform/index.ts";
import { createTestServices, renderAppHook } from "./testing.tsx";
import { usePlaceCall } from "./use-place-call.ts";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("usePlaceCall", () => {
  it("starts the call, shows it in CallKit and opens the call screen", async () => {
    const fake = createFakeCallKit();
    const ports = createFakePorts({ calls: { ...createFakePorts().calls, callKit: fake.callKit } });
    const services = createTestServices();
    const [chat] = await services.api.listConversations();
    const { result } = await renderAppHook(usePlaceCall, { services, ports });
    await act(() => {
      result.current.place(chat?.id ?? "", "Dad", "video");
    });
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalled();
    });
    const outgoing = fake.log[0];
    expect(outgoing).toMatchObject({ kind: "outgoing", name: "Dad", video: true });
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/call/[id]",
      params: { id: outgoing?.id },
    });
  });

  it("says why it couldn't start", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "startCall")
      .mockRejectedValueOnce(
        new ApiError({ status: 409, code: "BUSY", message: "They're on another call." }),
      )
      .mockRejectedValueOnce(new Error("offline"));
    const { result } = await renderAppHook(usePlaceCall, { services });
    await act(() => {
      result.current.place("c", "Dad", "audio");
    });
    await waitFor(() => {
      expect(result.current.error).toBe("They're on another call.");
    });
    await act(() => {
      result.current.place("c", "Dad", "audio");
    });
    await waitFor(() => {
      expect(result.current.error).toMatch(/Couldn't start the call/);
    });
  });
});
