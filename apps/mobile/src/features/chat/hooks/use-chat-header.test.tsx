import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useChatHeader } from "./use-chat-header.ts";

describe("useChatHeader", () => {
  it("names the person, their language and when they're online", async () => {
    const services = createTestServices();
    const chats = await services.api.listConversations();
    const chat = chats.find((c) => c.other.name === "Dad");
    const { result } = await renderAppHook(() => useChatHeader(chat?.id ?? "", chat), {
      services,
    });
    expect(result.current.name).toBe("Dad");
    expect(result.current.status).toBe("Reads Oʻzbekcha");
    await waitFor(() => {
      expect(result.current.myLanguage).toBe("English");
    });
    await act(() => {
      services.mock.setOnline([chat?.other.id ?? ""]);
    });
    expect(result.current.status).toBe("online");
  });

  it("has safe words before the chat is known", async () => {
    const { result } = await renderAppHook(() => useChatHeader("x", undefined));
    expect(result.current.name).toBe("");
    expect(result.current.online).toBe(false);
  });
});
