// Vercel's entry point. Vercel looks for the app in root files first, so this one picks the
// real one (src/index.ts, the only wiring place) over src/app.ts (createApp, no side effects).
export { default } from "./src/index.js";
