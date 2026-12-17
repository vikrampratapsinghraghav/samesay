import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageBar } from "./language-bar.tsx";

afterEach(cleanup);

describe("LanguageBar", () => {
  it("names both languages and opens the picker", () => {
    const onPick = vi.fn();
    render(
      <LanguageBar
        writerLanguage="English"
        readerLanguage="Oʻzbekcha"
        translate
        onTranslateChange={vi.fn()}
        onPick={onPick}
      />,
    );
    const pick = screen.getByRole("button", {
      name: /You write · they read\s*English\s*to\s*Oʻzbekcha/,
    });
    fireEvent.click(pick);
    expect(onPick).toHaveBeenCalledOnce();
  });

  it("turns translation off with the switch", () => {
    const onTranslateChange = vi.fn();
    render(
      <LanguageBar
        writerLanguage="English"
        readerLanguage="Oʻzbekcha"
        translate
        onTranslateChange={onTranslateChange}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Translate" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(onTranslateChange).toHaveBeenCalledWith(false);
  });

  it("says translation is off when it is", () => {
    render(
      <LanguageBar
        writerLanguage="English"
        readerLanguage="Oʻzbekcha"
        translate={false}
        onTranslateChange={vi.fn()}
      />,
    );
    expect(screen.getByText("Translation is off")).toBeTruthy();
    expect(screen.getByText("You both see the original")).toBeTruthy();
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });
});
