import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Bubble, MessageList } from "./bubble.tsx";

afterEach(cleanup);

const THEIRS = {
  side: "theirs",
  text: "Shall we talk this evening?",
  original: "Bugun kechqurun gaplashamizmi?",
  originalLanguage: "Oʻzbekcha",
} as const;

describe("Bubble", () => {
  it("shows the reader's text with the original and its language name underneath", () => {
    render(<Bubble {...THEIRS} first time="09:25" />);
    expect(screen.getByText("Shall we talk this evening?")).toBeTruthy();
    expect(screen.getByText("Oʻzbekcha")).toBeTruthy();
    expect(screen.getByText("Bugun kechqurun gaplashamizmi?")).toBeTruthy();
    expect(screen.getByText("09:25")).toBeTruthy();
  });

  it("hides and shows the original when tapped", () => {
    render(<Bubble {...THEIRS} />);
    const toggle = screen.getByRole("button", { name: /Shall we talk/ });
    const alt = screen.getByText("Bugun kechqurun gaplashamizmi?");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.getAttribute("aria-controls")).toBe(alt.id);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(alt.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(alt.hidden).toBe(false);
  });

  it("can be controlled from outside", () => {
    const onAltHiddenChange = vi.fn();
    render(<Bubble {...THEIRS} altHidden onAltHiddenChange={onAltHiddenChange} />);
    const toggle = screen.getByRole("button", { name: /Shall we talk/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(onAltHiddenChange).toHaveBeenCalledWith(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("is plain text, not a button, when there is no original", () => {
    render(<Bubble side="theirs" text="Hello" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names the ticks on your messages", () => {
    render(
      <>
        <Bubble side="mine" text="A" time="09:26" status="pending" />
        <Bubble side="mine" text="B" time="09:26" status="sent" />
        <Bubble side="mine" text="C" time="09:26" status="read" />
      </>,
    );
    expect(screen.getByRole("img", { name: "Sending" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Sent" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Read" })).toBeTruthy();
  });

  it("shows the original and Translating… while the translation loads", () => {
    render(
      <Bubble
        side="theirs"
        translating
        original="Ha, juda chiroyli!"
        originalLanguage="Oʻzbekcha"
      />,
    );
    expect(screen.getByText("Ha, juda chiroyli!")).toBeTruthy();
    expect(screen.getByText("Translating…")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("says Not sent as an alert and retries", () => {
    const onRetry = vi.fn();
    render(<Bubble side="mine" text="See you on Friday then." status="failed" onRetry={onRetry} />);
    expect(screen.getByRole("alert").textContent).toBe("Not sent");
    expect(screen.queryByRole("img", { name: "Sent" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("plays a voice note and shows its transcript and original", () => {
    const onPlayToggle = vi.fn();
    const { rerender } = render(
      <Bubble
        side="theirs"
        voice={{ duration: "0:16", progress: 0.6, onPlayToggle }}
        text="Great, I'll wait!"
        original="Zoʻr, kutaman!"
        originalLanguage="Oʻzbekcha"
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Play voice message" }));
    expect(onPlayToggle).toHaveBeenCalledOnce();
    expect(screen.getByText("0:16")).toBeTruthy();
    expect(screen.getByText("Great, I'll wait!")).toBeTruthy();
    expect(screen.getByText("Zoʻr, kutaman!")).toBeTruthy();
    rerender(<Bubble side="theirs" voice={{ duration: "0:16", playing: true }} />);
    expect(screen.getByRole("button", { name: "Pause voice message" })).toBeTruthy();
  });

  it("describes a photo, with or without a real image", () => {
    render(
      <>
        <Bubble side="theirs" photo={{ alt: "Garden in spring" }} text="Our garden" />
        <Bubble side="mine" photo={{ src: "/x.jpg", alt: "Cake" }} />
      </>,
    );
    expect(screen.getByRole("img", { name: "Garden in spring" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Cake" }).getAttribute("src")).toBe("/x.jpg");
  });

  it("shows the author above the first bubble only", () => {
    const { rerender } = render(
      <Bubble side="theirs" text="Hi" first author={{ name: "Oydin opa" }} />,
    );
    expect(screen.getByText("Oydin opa")).toBeTruthy();
    rerender(<Bubble side="theirs" text="Hi" author={{ name: "Oydin opa" }} />);
    expect(screen.queryByText("Oydin opa")).toBeNull();
  });
});

describe("MessageList", () => {
  it("announces new messages politely", () => {
    render(
      <MessageList label="Messages with Mexriniso">
        <Bubble side="theirs" text="Hi" />
      </MessageList>,
    );
    const log = screen.getByRole("log", { name: "Messages with Mexriniso" });
    expect(log.getAttribute("aria-live")).toBe("polite");
  });

  it("can say why it failed, e.g. not translated", () => {
    render(<Bubble side="mine" text="Hello" status="failed" failedLabel="Not translated" />);
    expect(screen.getByRole("alert").textContent).toBe("Not translated");
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });
});
