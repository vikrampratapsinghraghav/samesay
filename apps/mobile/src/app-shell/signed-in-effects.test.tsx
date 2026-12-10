import { createTestServices, renderApp } from "./testing.tsx";
import { createFakePorts, type PushTarget } from "../platform/index.ts";
import { SignedInEffects } from "./signed-in-effects.tsx";
import { waitFor } from "@testing-library/react-native";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const CHAT = "00000000-0000-4000-8000-000000000099";

describe("SignedInEffects", () => {
  it("registers push tokens and opens the chat of a tapped notification", async () => {
    const services = createTestServices();
    services.push = {
      tokens: () =>
        Promise.resolve([
          { token: "a1", platform: "ios", environment: "sandbox", purpose: "messages" },
        ]),
    };
    const register = jest.spyOn(services.api, "registerDevice");
    let open: (target: PushTarget) => void = () => undefined;
    const ports = createFakePorts({
      notifications: {
        token: () => Promise.resolve(null),
        onOpen: (listener) => {
          open = listener;
          return () => undefined;
        },
      },
    });
    await renderApp(<SignedInEffects />, { services, ports });
    await waitFor(() => {
      expect(register).toHaveBeenCalledWith(
        expect.objectContaining({ token: "a1", purpose: "messages" }),
      );
    });
    open({ conversationId: CHAT });
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/chat/[id]", params: { id: CHAT } });
  });
});
