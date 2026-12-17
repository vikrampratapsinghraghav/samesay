import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HeroDemo } from "./hero-demo.tsx";

afterEach(cleanup);

describe("HeroDemo", () => {
  it("is one image with a spoken description", () => {
    render(<HeroDemo />);
    const img = screen.getByRole("img", {
      name: "A message in Oʻzbekcha turns into English, and a reply goes back",
    });
    expect(img.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows the English demo by default", () => {
    render(<HeroDemo />);
    expect(screen.getByText("Salom! Qalaysiz?")).toBeDefined();
    expect(screen.getByText("Hi! How are you?")).toBeDefined();
    expect(screen.getByText("Translated from Oʻzbekcha")).toBeDefined();
    expect(screen.getByText("I'm great, thank you!")).toBeDefined();
    expect(screen.getByText("Sent as Oʻzbekcha")).toBeDefined();
  });

  it("speaks the visitor's language when given it", () => {
    render(
      <HeroDemo
        translated="Привет! Как дела?"
        translatedNote="Переведено с узбекского"
        reply="Отлично, спасибо!"
        label="Сообщение на узбекском превращается в русское, и ответ уходит обратно"
      />,
    );
    expect(screen.getByText("Привет! Как дела?")).toBeDefined();
    expect(screen.getByRole("img", { name: /Сообщение на узбекском/ })).toBeDefined();
  });
});
