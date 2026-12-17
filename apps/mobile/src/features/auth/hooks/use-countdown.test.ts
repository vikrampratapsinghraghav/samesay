import { act, renderHook } from "@testing-library/react-native";
import { useCountdown } from "./use-countdown.ts";

describe("useCountdown", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("counts down to zero and can start again", async () => {
    const { result } = await renderHook(() => useCountdown(3));
    expect(result.current.left).toBe(3);
    for (let i = 0; i < 5; i++) {
      await act(() => {
        jest.advanceTimersByTime(1000);
      });
    }
    expect(result.current.left).toBe(0);
    await act(() => {
      result.current.restart();
    });
    expect(result.current.left).toBe(3);
  });
});
