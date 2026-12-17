import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SendButton } from "./send-button.tsx";

afterEach(cleanup);

describe("SendButton", () => {
  it("records a voice message when the box is empty", () => {
    const onRecord = vi.fn();
    const onSend = vi.fn();
    render(<SendButton hasText={false} onRecord={onRecord} onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: "Record voice message" }));
    expect(onRecord).toHaveBeenCalledOnce();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("sends when there is text", () => {
    const onSend = vi.fn();
    render(<SendButton hasText onSend={onSend} />);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSend).toHaveBeenCalledOnce();
  });
});
