import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AnswerButtons, CallButton, CallControls } from "./call-controls.tsx";

afterEach(cleanup);

describe("CallButton", () => {
  it("is named by its label and runs onClick", () => {
    const onClick = vi.fn();
    render(<CallButton icon="end" label="End call" tone="end" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("says whether a toggle is on", () => {
    render(
      <>
        <CallButton icon="captions" label="Captions" active />
        <CallButton icon="mic" label="Mute" active={false} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Captions" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Mute" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("is not a toggle when active is left out", () => {
    render(<CallButton icon="end" label="End call" tone="end" />);
    expect(screen.getByRole("button").hasAttribute("aria-pressed")).toBe(false);
  });

  it("keeps its icon out of the accessibility tree", () => {
    render(<CallButton icon="flip" label="Flip camera" />);
    const svg = screen.getByRole("button").querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("CallControls", () => {
  it("groups its buttons under one name", () => {
    render(
      <CallControls>
        <CallButton icon="mic" label="Mute" active={false} />
        <CallButton icon="end" label="End call" tone="end" />
      </CallControls>,
    );
    const group = screen.getByRole("group", { name: "Call controls" });
    expect(group.querySelectorAll("button")).toHaveLength(2);
  });
});

describe("AnswerButtons", () => {
  it("declines and accepts", () => {
    const onDecline = vi.fn();
    const onAccept = vi.fn();
    render(<AnswerButtons kind="video" onDecline={onDecline} onAccept={onAccept} />);
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(onDecline).toHaveBeenCalledOnce();
    expect(onAccept).toHaveBeenCalledOnce();
  });

  it("shows each word under its button", () => {
    render(<AnswerButtons kind="voice" onDecline={vi.fn()} onAccept={vi.fn()} />);
    expect(screen.getByText("Decline")).toBeDefined();
    expect(screen.getByText("Accept")).toBeDefined();
  });
});
