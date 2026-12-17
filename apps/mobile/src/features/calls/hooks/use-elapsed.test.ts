import { act, renderHook } from "@testing-library/react-native";
import { useElapsed } from "./use-elapsed.ts";

describe("useElapsed", () => {
  it("counts seconds from the start and ticks", async () => {
    jest.useFakeTimers();
    let clock = Date.parse("2026-12-10T10:00:05.000Z");
    const now = () => clock;
    const { result } = await renderHook(() => useElapsed("2026-12-10T10:00:00.000Z", now));
    expect(result.current).toBe(5);
    clock += 3000;
    await act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(result.current).toBe(8);
    jest.useRealTimers();
  });

  it("is null with no start", async () => {
    const { result } = await renderHook(() => useElapsed(null));
    expect(result.current).toBeNull();
  });
});
