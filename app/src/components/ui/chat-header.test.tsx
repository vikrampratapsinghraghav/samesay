import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatHeader } from "./chat-header.tsx";

afterEach(cleanup);

describe("ChatHeader", () => {
  it("shows who you are talking to and their status", () => {
    render(<ChatHeader name="Mexriniso" status="online" online />);
    expect(screen.getByRole("heading", { name: "Mexriniso" })).toBeDefined();
    expect(screen.getByText("online")).toBeDefined();
  });

  it("goes back and starts calls", () => {
    const onBack = vi.fn();
    const onVoiceCall = vi.fn();
    const onVideoCall = vi.fn();
    render(
      <ChatHeader
        name="Dad"
        status="last seen 09:12"
        onBack={onBack}
        onVoiceCall={onVoiceCall}
        onVideoCall={onVideoCall}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Voice call" }));
    fireEvent.click(screen.getByRole("button", { name: "Video call" }));
    expect(onBack).toHaveBeenCalledOnce();
    expect(onVoiceCall).toHaveBeenCalledOnce();
    expect(onVideoCall).toHaveBeenCalledOnce();
  });

  it("opens more options when asked, and hides the button otherwise", () => {
    const onMore = vi.fn();
    const { rerender } = render(<ChatHeader name="Dad" status="online" />);
    expect(screen.queryByRole("button", { name: "More options" })).toBeNull();
    rerender(<ChatHeader name="Dad" status="online" onMore={onMore} />);
    fireEvent.click(screen.getByRole("button", { name: "More options" }));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it("hides the call buttons when calls are off", () => {
    render(<ChatHeader name="Dad" status="online" calls={false} />);
    expect(screen.queryByRole("button", { name: "Voice call" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Video call" })).toBeNull();
  });
});
