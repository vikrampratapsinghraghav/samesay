import { act, renderHook } from "@testing-library/react-native";
import { useDebounced } from "./use-debounced.ts";

describe("useDebounced", () => {
  it("passes the value on after a pause", async () => {
    jest.useFakeTimers();
    const { result, rerender, unmount } = await renderHook(
      ({ value }: { value: string }) => useDebounced(value, 300),
      { initialProps: { value: "a" } },
    );
    await rerender({ value: "ab" });
    expect(result.current).toBe("a");
    await act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(result.current).toBe("ab");
    await unmount();
    jest.useRealTimers();
  });
});
