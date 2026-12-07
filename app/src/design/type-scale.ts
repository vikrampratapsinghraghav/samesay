/**
 * Text sizes are rem (tokens.css), with 1rem = 17px, the iPhone body size. On iPhone the
 * root takes the system body font (base.css, html.ios), so every size follows Dynamic Type.
 * Android's web view and browsers scale text on their own, so they keep the 17px root.
 */
export function markPlatform(platform: string, root: HTMLElement = document.documentElement) {
  if (platform === "ios") root.classList.add("ios");
}
