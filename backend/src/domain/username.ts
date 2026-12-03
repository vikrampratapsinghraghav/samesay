import { z } from "zod";

/** A username as people type it: 3–30 letters, digits or _; stored lowercase. */
export const usernameSchema = z
  .string()
  .regex(/^[A-Za-z0-9_]{3,30}$/, "3–30 letters, digits or _")
  .transform((u) => u.toLowerCase());

/** New accounts get "u" + hex as a placeholder; nobody may pick a name that looks like one. */
export const isPlaceholderUsername = (username: string): boolean =>
  /^u[0-9a-f]{12,}$/.test(username);
