import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockServices, wrapperFor } from "../test/render.tsx";
import { useVoice, useVoiceChange } from "./voice.ts";

describe("voice hooks", () => {
  it("uploads a recording, then deletes the voice", async () => {
    const services = mockServices();
    const { result } = renderHook(() => ({ voice: useVoice(), change: useVoiceChange() }), {
      wrapper: wrapperFor(services),
    });
    await waitFor(() => {
      expect(result.current.voice.data?.status).toBe("ready");
    });
    act(() => {
      result.current.change.upload.mutate({
        uri: "file:///v.m4a",
        name: "v.m4a",
        type: "audio/m4a",
      });
    });
    await waitFor(() => {
      expect(result.current.voice.data?.status).toBe("processing");
    });
    act(() => {
      result.current.change.remove.mutate();
    });
    await waitFor(() => {
      expect(result.current.voice.data).toBeNull();
    });
  });
});
