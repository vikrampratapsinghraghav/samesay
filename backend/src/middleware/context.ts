import type { RequestIdVariables } from "hono/request-id";
import type { Principal } from "../domain/principal.js";

/** Hono environment shared by every middleware and route. */
export interface AppEnv {
  Variables: RequestIdVariables & {
    /** Set by requireAuth; undefined on routes without it. */
    principal: Principal | undefined;
  };
}
