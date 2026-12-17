import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChatList } from "./chat-row.tsx";
import { CallRow } from "./call-row.tsx";

afterEach(cleanup);

describe("CallRow", () => {
  it("shows the direction and length, and calls back", () => {
    const onCallBack = vi.fn();
    render(
      <ChatList label="Recent calls">
        <CallRow name="Mexriniso" direction="incoming" duration="24 min" onCallBack={onCallBack} />
      </ChatList>,
    );
    expect(screen.getByRole("listitem").textContent).toContain("Incoming · 24 min");
    fireEvent.click(screen.getByRole("button", { name: "Call Mexriniso" }));
    expect(onCallBack).toHaveBeenCalledOnce();
  });

  it("offers a video call back after a video call", () => {
    render(<CallRow name="Oydin opa" direction="outgoing" duration="8 min" media="video" />);
    expect(screen.getByRole("listitem").textContent).toContain("Outgoing · 8 min");
    expect(screen.getByRole("button", { name: "Video call Oydin opa" })).toBeTruthy();
  });

  it("says Missed and No answer in words, without a duration", () => {
    render(
      <>
        <CallRow name="Dad" direction="missed" duration="3 min" />
        <CallRow name="James" direction="no-answer" />
      </>,
    );
    const [missed, noAnswer] = screen.getAllByRole("listitem");
    expect(missed?.textContent).toContain("Missed");
    expect(missed?.textContent).not.toContain("3 min");
    expect(noAnswer?.textContent).toContain("No answer");
  });
});
