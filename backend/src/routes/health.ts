import { Hono } from "hono";
import type { AppEnv } from "../middleware/context.js";

/** Liveness: the process is up. Says nothing about dependencies (see /api/ready). */
export const health = new Hono<AppEnv>().get("/", (c) => c.json({ status: "ok" as const }));
