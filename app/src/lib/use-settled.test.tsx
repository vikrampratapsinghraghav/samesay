import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSettled } from "./use-settled.ts";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("useSettled", () => {
  it("only takes the value once typing pauses", () => {
    const { result, rerender } = renderHook(({ v }) => useSettled(v, 400), {
      initialProps: { v: "+99890" },
    });
    rerender({ v: "+998901" });
    rerender({ v: "+9989011" });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe("+99890");
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(result.current).toBe("+9989011");
  });
});
