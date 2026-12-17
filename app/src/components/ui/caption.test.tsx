import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Caption } from "./caption.tsx";

afterEach(cleanup);

describe("Caption", () => {
  it("shows the speaker, the translation and the original", () => {
    render(
      <Caption
        speaker="Mexriniso"
        text="How are the children? Is everyone well?"
        original="Bolalar qalay? Hammasi yaxshimi?"
      />,
    );
    expect(screen.getByText("Mexriniso")).toBeDefined();
    expect(screen.getByText("How are the children? Is everyone well?")).toBeDefined();
    expect(screen.getByText("Bolalar qalay? Hammasi yaxshimi?")).toBeDefined();
  });

  it("announces new captions politely", () => {
    const { container } = render(<Caption speaker="You" text="Hello" original="Salom" />);
    expect(container.firstElementChild?.getAttribute("aria-live")).toBe("polite");
  });

  it("marks the language of the original", () => {
    render(<Caption speaker="You" text="Hello" original="Salom" originalLang="uz" />);
    expect(screen.getByText("Salom").getAttribute("lang")).toBe("uz");
  });
});
