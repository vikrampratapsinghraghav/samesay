import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useThread } from "./use-thread.ts";

async function threadWith(name: string) {
  const services = createTestServices();
  const chats = await services.api.listConversations();
  const id = chats.find((c) => c.other.name === name)?.id ?? "";
  const hook = await renderAppHook(() => useThread(id), { services });
  await waitFor(() => {
    expect(hook.result.current.rows.length).toBeGreaterThan(0);
  });
  return hook;
}

describe("useThread", () => {
  it("sends with a fresh clientId and shows it at once", async () => {
    const { result } = await threadWith("Dad");
    await act(() => {
      result.current.send("Hello");
    });
    await waitFor(() => {
      expect(result.current.rows[0]).toMatchObject({ kind: "message", bubble: { text: "Hello" } });
    });
  });

  it("resends an unsent message with the same clientId", async () => {
    const { result, services } = await threadWith("Dad");
    const send = jest
      .spyOn(services.api, "sendMessage")
      .mockRejectedValueOnce(new Error("offline"));
    await act(() => {
      result.current.send("Hi");
    });
    await waitFor(() => {
      expect(result.current.rows[0]).toMatchObject({ retry: "resend" });
    });
    const row = result.current.rows[0];
    if (row?.kind !== "message") throw new Error("expected a message row");
    await act(() => {
      result.current.retry(row);
    });
    await waitFor(() => {
      expect(send).toHaveBeenCalledTimes(2);
    });
    expect(send.mock.calls[1]?.[2]).toBe(send.mock.calls[0]?.[2]);
  });

  it("does nothing for a row with no retry", async () => {
    const { result, services } = await threadWith("Dad");
    const send = jest.spyOn(services.api, "sendMessage");
    const row = result.current.rows.find((r) => r.kind === "message");
    if (row?.kind !== "message") throw new Error("expected a message row");
    await act(() => {
      result.current.retry({ ...row, retry: null });
    });
    expect(send).not.toHaveBeenCalled();
  });
});
