import { ApiError } from "@samesay/core";
import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useStartChat } from "./use-start-chat.ts";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));

describe("useStartChat", () => {
  it("opens the chat and shows it", async () => {
    const { result } = await renderAppHook(() => useStartChat());
    await act(() => {
      result.current.start("zarina");
    });
    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalled();
    });
  });

  it("keeps the reason when the chat can't open", async () => {
    const base = createTestServices();
    const services = {
      ...base,
      api: {
        ...base.api,
        openConversation: () =>
          Promise.reject(new ApiError({ status: 404, code: "NOT_FOUND", message: "Nobody" })),
      },
    };
    const { result } = await renderAppHook(() => useStartChat(), { services });
    await act(() => {
      result.current.start("ghost");
    });
    await waitFor(() => {
      expect(result.current.error).toBe("Nobody");
    });
  });
});
