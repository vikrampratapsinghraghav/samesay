import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockServices, wrapperFor } from "../test/render.tsx";
import { useCall, useCallAction, useCalls, useIncomingCalls, useStartCall } from "./calls.ts";

describe("call hooks", () => {
  it("starts a call, follows it live and ends it", async () => {
    const services = mockServices();
    const chat = (await services.api.listConversations())[0];
    if (!chat) throw new Error("no chat");
    const wrapper = wrapperFor(services);
    const start = renderHook(() => useStartCall(), { wrapper });
    act(() => {
      start.result.current.mutate({ conversationId: chat.id, type: "audio" });
    });
    await waitFor(() => {
      expect(start.result.current.data?.state).toBe("ringing");
    });
    const callId = start.result.current.data?.id ?? "";
    const one = renderHook(() => ({ call: useCall(callId), act: useCallAction(callId) }), {
      wrapper,
    });
    await waitFor(() => {
      expect(one.result.current.call.data?.id).toBe(callId);
    });
    act(() => {
      one.result.current.act.mutate("end");
    });
    await waitFor(() => {
      expect(one.result.current.call.data?.state).toBe("ended");
    });
    const list = renderHook(() => useCalls(), { wrapper });
    await waitFor(() => {
      expect(list.result.current.data?.some((i) => i.call.id === callId)).toBe(true);
    });
    services.mock.dispose();
  });

  it.each(["answer", "decline"] as const)("can %s a ringing call", async (action) => {
    const services = mockServices();
    const answer = vi.spyOn(services.api, "answerCall");
    const call = services.mock.simulateIncomingCall();
    const { result } = renderHook(() => useCallAction(call.id), {
      wrapper: wrapperFor(services),
    });
    act(() => {
      result.current.mutate(action);
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    if (action === "answer") expect(answer).toHaveBeenCalledWith(call.id, "test-device");
  });

  it("cancels a call you started", async () => {
    const services = mockServices();
    const chat = (await services.api.listConversations())[0];
    const call = await services.api.startCall(chat?.id ?? "", "video");
    const { result } = renderHook(() => useCallAction(call.id), {
      wrapper: wrapperFor(services),
    });
    act(() => {
      result.current.mutate("cancel");
    });
    await waitFor(() => {
      expect(result.current.data?.state).toBe("cancelled");
    });
    services.mock.dispose();
  });

  it("tells you when someone rings you", async () => {
    const services = mockServices();
    const onRing = vi.fn();
    renderHook(
      () => {
        useIncomingCalls(onRing);
      },
      { wrapper: wrapperFor(services) },
    );
    const call = services.mock.simulateIncomingCall();
    await waitFor(() => {
      expect(onRing).toHaveBeenCalledWith(call.id);
    });
  });
});
