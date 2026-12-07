import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Composer } from "./composer.tsx";

afterEach(cleanup);

describe("Composer", () => {
  it("asks for text in the writer's language", () => {
    render(<Composer writerLanguage="English" onSend={vi.fn()} />);
    const box = screen.getByRole("textbox", { name: "Message" });
    expect(box.getAttribute("placeholder")).toBe("Write in English");
  });

  it("records when empty and sends trimmed text when typed, then clears", () => {
    const onSend = vi.fn();
    const onRecord = vi.fn();
    render(<Composer writerLanguage="English" onSend={onSend} onRecord={onRecord} />);
    fireEvent.click(screen.getByRole("button", { name: "Record voice message" }));
    expect(onRecord).toHaveBeenCalledOnce();

    const box = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Message" });
    fireEvent.change(box, { target: { value: "  See you at eight  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSend).toHaveBeenCalledWith("See you at eight");
    expect(box.value).toBe("");
    expect(screen.getByRole("button", { name: "Record voice message" })).toBeTruthy();
  });

  it("does not offer Send for spaces only", () => {
    render(<Composer writerLanguage="English" onSend={vi.fn()} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "   " } });
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  });

  it("opens the attach sheet", () => {
    const onAttach = vi.fn();
    render(<Composer writerLanguage="Oʻzbekcha" onSend={vi.fn()} onAttach={onAttach} />);
    fireEvent.click(screen.getByRole("button", { name: "Attach" }));
    expect(onAttach).toHaveBeenCalledOnce();
  });
});

describe("Composer typing", () => {
  it("reports typing, but not on every key", () => {
    const onTyping = vi.fn();
    render(<Composer writerLanguage="English" onSend={vi.fn()} onTyping={onTyping} />);
    const box = screen.getByRole("textbox", { name: "Message" });
    fireEvent.change(box, { target: { value: "H" } });
    fireEvent.change(box, { target: { value: "Hi" } });
    expect(onTyping).toHaveBeenCalledOnce();
  });

  it("has no Attach button when there's nothing to attach with", () => {
    render(<Composer writerLanguage="English" onSend={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Attach" })).toBeNull();
  });
});
