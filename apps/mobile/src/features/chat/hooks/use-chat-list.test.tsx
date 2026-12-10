import { waitFor } from "@testing-library/react-native";
import { renderAppHook } from "../../../app-shell/testing.tsx";
import { previewOf, useChatList } from "./use-chat-list.ts";

describe("useChatList", () => {
  it("lists the mock chats with previews", async () => {
    const { result } = await renderAppHook(() => useChatList());
    await waitFor(() => {
      expect(result.current.items.length).toBeGreaterThan(0);
    });
    const first = result.current.items[0];
    expect(first?.name).toEqual(expect.any(String));
    expect(first?.preview).toEqual(expect.any(String));
  });

  it("words every kind of last message", () => {
    expect(previewOf({ kind: "text", text: "Hi", own: true })).toBe("You: Hi");
    expect(previewOf({ kind: "text", text: "Hi" })).toBe("Hi");
    expect(previewOf({ kind: "voice", duration: "0:16" })).toBe("Voice message · 0:16");
    expect(previewOf({ kind: "photo" })).toBe("Photo");
    expect(previewOf({ kind: "failed" })).toBe("Not sent");
  });
});
