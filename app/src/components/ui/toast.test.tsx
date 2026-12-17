import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toast } from "./toast.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Toast", () => {
  it("announces the message politely", () => {
    render(<Toast message="Invite link copied" />);
    expect(screen.getByRole("status").textContent).toBe("Invite link copied");
  });

  it("finishes after 3 seconds", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<Toast message="Saved" onDone={onDone} />);
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(onDone).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDone).toHaveBeenCalledOnce();
  });
});
