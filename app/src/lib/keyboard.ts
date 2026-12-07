/**
 * Keeps --keyboard-inset on <html> equal to how much of the screen the on-screen keyboard
 * covers. Form screens shrink by it, so their buttons (Send code) stay above the keyboard
 * even where the web view doesn't resize for it. Where the web view does resize, it stays 0.
 */
export function watchKeyboard(win: Window = window): void {
  const viewport = win.visualViewport;
  const root = win.document.documentElement;
  const update = () => {
    const covered = viewport ? win.innerHeight - viewport.height - viewport.offsetTop : 0;
    root.style.setProperty("--keyboard-inset", `${String(Math.max(0, Math.round(covered)))}px`);
  };
  update();
  viewport?.addEventListener("resize", update);
  viewport?.addEventListener("scroll", update);
}
