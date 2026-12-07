// Vercel's entry point. Vercel checks root files before src/ and only takes a file that imports
// "hono", so this one picks the real app (src/index.ts, the only wiring place) over src/app.ts
// (createApp, no side effects).
import type { Hono } from "hono";
import app from "./src/index.js";
import type { AppEnv } from "./src/middleware/context.js";

const entry: Hono<AppEnv> = app;
export default entry;
