import { describe, expect, it } from "vitest";
import { watchKeyboard } from "./keyboard.ts";

/** A window whose visible area shrinks when the keyboard opens. */
function fakeWindow() {
  const listeners: (() => void)[] = [];
  const viewport = {
    height: 800,
    offsetTop: 0,
    addEventListener: (_: string, fn: () => void) => listeners.push(fn),
    removeEventListener: () => undefined,
  };
  const root = document.createElement("html");
  const win = { innerHeight: 800, visualViewport: viewport, document: { documentElement: root } };
  const keyboard = (height: number) => {
    viewport.height = 800 - height;
    for (const fn of listeners) fn();
  };
  return { win: win as unknown as Window, root, keyboard };
}

describe("watchKeyboard", () => {
  it("publishes how much the keyboard covers, so buttons can sit above it", () => {
    const { win, root, keyboard } = fakeWindow();
    watchKeyboard(win);
    expect(root.style.getPropertyValue("--keyboard-inset")).toBe("0px");
    keyboard(300);
    expect(root.style.getPropertyValue("--keyboard-inset")).toBe("300px");
    keyboard(0);
    expect(root.style.getPropertyValue("--keyboard-inset")).toBe("0px");
  });

  it("does nothing where the browser can't tell", () => {
    const root = document.createElement("html");
    const win = { innerHeight: 800, document: { documentElement: root } } as unknown as Window;
    expect(() => {
      watchKeyboard(win);
    }).not.toThrow();
  });
});
