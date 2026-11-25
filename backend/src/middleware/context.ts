import type { RequestIdVariables } from "hono/request-id";

/** Hono environment shared by every middleware and route. */
export interface AppEnv {
  Variables: RequestIdVariables;
}
